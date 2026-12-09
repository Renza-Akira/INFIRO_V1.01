<?php
namespace App\Repositories;
use PDO;
/** Query INFIRO CLOUD: katalog Play Store, ulasan, versi, sesi aplikasi, database developer, audit. */
class CloudRepository {
    public function __construct(private PDO $db) {}
    public function one(string $sql, array $a = []): ?array { $s = $this->db->prepare($sql); $s->execute($a); return $s->fetch() ?: null; }
    public function all(string $sql, array $a = []): array { $s = $this->db->prepare($sql); $s->execute($a); return $s->fetchAll(); }
    public function run(string $sql, array $a = []): int { $s = $this->db->prepare($sql); $s->execute($a); return $s->rowCount(); }
    public function pdo(): PDO { return $this->db; }
    /** Katalog: aplikasi 'pending'/'rejected' hanya terlihat oleh pemilik dan admin. */
    public function catalog(int $uid, bool $admin): array {
        return $this->all('SELECT g.slug,g.name,g.genre,g.description,g.status,g.kind,g.app_type,g.version,g.version_code,g.approval,g.size_bytes,g.created_at,(g.cover_name IS NOT NULL) has_cover,
            COALESCE(u.display_name,"INFIRO") dev,(i.user_id IS NOT NULL) installed,(i.user_id IS NOT NULL AND i.version_code<g.version_code) outdated,(g.owner_id=?) mine,
            (SELECT ROUND(AVG(rating),1) FROM game_reviews r WHERE r.game_id=g.id) rating,(SELECT COUNT(*) FROM game_reviews r WHERE r.game_id=g.id) rating_count,
            (SELECT COUNT(*) FROM user_game_installs x WHERE x.game_id=g.id) installs
            FROM games g LEFT JOIN users u ON u.id=g.owner_id LEFT JOIN user_game_installs i ON i.game_id=g.id AND i.user_id=?
            WHERE g.status<>"disabled" AND (g.approval="approved" OR g.owner_id=? OR ?=1) ORDER BY g.kind,g.id', [$uid, $uid, $uid, $admin ? 1 : 0]);
    }
    public function game(string $slug): ?array { return $this->one('SELECT * FROM games WHERE slug=?', [$slug]); }
    public function audit(?int $gid, ?int $uid, string $action, string $detail = ''): void {
        $this->run('INSERT INTO app_audit_logs(game_id,user_id,action,detail,ip) VALUES(?,?,?,?,?)', [$gid, $uid, $action, mb_substr($detail, 0, 250), substr($_SERVER['REMOTE_ADDR'] ?? '', 0, 45)]);
    }
    public function installedVersion(int $uid, int $gid): ?int { $r = $this->one('SELECT version_code FROM user_game_installs WHERE user_id=? AND game_id=?', [$uid, $gid]); return $r ? (int)$r['version_code'] : null; }
    public function syncInstall(int $uid, int $gid): void { $this->run('UPDATE user_game_installs SET version_code=(SELECT version_code FROM games WHERE id=?) WHERE user_id=? AND game_id=?', [$gid, $uid, $gid]); }
    public function installedUsers(int $gid): array { return array_column($this->all('SELECT user_id FROM user_game_installs WHERE game_id=?', [$gid]), 'user_id'); }
    // --- ulasan
    public function reviewSummary(int $gid): array {
        $d = $this->all('SELECT rating,COUNT(*) n FROM game_reviews WHERE game_id=? GROUP BY rating', [$gid]); $dist = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0]; $n = 0; $t = 0;
        foreach ($d as $r) { $dist[(int)$r['rating']] = (int)$r['n']; $n += (int)$r['n']; $t += (int)$r['rating'] * (int)$r['n']; }
        return ['average' => $n ? round($t / $n, 1) : 0, 'count' => $n, 'dist' => $dist];
    }
    public function reviews(int $gid, int $uid): array {
        return $this->all('SELECT r.rating,r.comment,r.updated_at,u.display_name name,(r.user_id=?) mine FROM game_reviews r JOIN users u ON u.id=r.user_id WHERE r.game_id=? ORDER BY r.updated_at DESC LIMIT 40', [$uid, $gid]);
    }
    public function saveReview(int $gid, int $uid, int $rating, string $comment): void {
        $this->run('INSERT INTO game_reviews(game_id,user_id,rating,comment) VALUES(?,?,?,?) ON DUPLICATE KEY UPDATE rating=VALUES(rating),comment=VALUES(comment)', [$gid, $uid, $rating, $comment]);
    }
    public function deleteReview(int $gid, int $uid): void { $this->run('DELETE FROM game_reviews WHERE game_id=? AND user_id=?', [$gid, $uid]); }
    // --- sesi (siapa yang membuka aplikasi, real-time)
    public function startSession(int $gid, int $uid): int { $this->run('INSERT INTO app_sessions(game_id,user_id,started_at,last_seen) VALUES(?,?,UTC_TIMESTAMP(),UTC_TIMESTAMP())', [$gid, $uid]); return (int)$this->db->lastInsertId(); }
    public function ping(int $sid, int $uid, int $gid): bool { return $this->run('UPDATE app_sessions SET last_seen=UTC_TIMESTAMP() WHERE id=? AND user_id=? AND game_id=?', [$sid, $uid, $gid]) > 0; }
    // --- versi
    public function addVersion(int $gid, string $ver, int $code, string $notes, int $size, string $status, int $by): void {
        $this->run('INSERT INTO app_versions(game_id,version,version_code,notes,size_bytes,status,created_by) VALUES(?,?,?,?,?,?,?)', [$gid, $ver, $code, mb_substr($notes, 0, 300), $size, $status, $by]);
    }
    public function dbInfo(int $gid): ?array { return $this->one('SELECT * FROM app_databases WHERE game_id=?', [$gid]); }
    public function nextVersionCode(int $gid): int { return (int)$this->one('SELECT COALESCE(MAX(version_code),0)+1 c FROM app_versions WHERE game_id=?', [$gid])['c']; }
}
