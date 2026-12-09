<?php
namespace App\Repositories;
use PDO;
class GameRepository {
    public function __construct(private PDO $db) {}
    public function bySlug(string $slug): ?array { $s = $this->db->prepare('SELECT * FROM games WHERE slug=?'); $s->execute([$slug]); return $s->fetch() ?: null; }
    public function listWithStats(int $uid): array {
        $s = $this->db->prepare('SELECT g.slug,g.name,g.genre,g.description,g.status,g.kind,(g.cover_name IS NOT NULL) has_cover,COALESCE(t.total_play_seconds,0) total_play_seconds,COALESCE(t.best_score,0) best_score,COALESCE(t.current_level,1) current_level,t.last_played_at,
            (SELECT COUNT(*) FROM game_saves gs WHERE gs.user_id=? AND gs.game_id=g.id) has_save
            FROM games g LEFT JOIN game_statistics t ON t.game_id=g.id AND t.user_id=? WHERE g.status<>"disabled" AND g.app_type="html" AND g.id IN (SELECT game_id FROM user_game_installs WHERE user_id=?) ORDER BY g.id');
        $s->execute([$uid, $uid, $uid]); return $s->fetchAll();
    }
    public function listSaves(int $uid): array {
        $s = $this->db->prepare('SELECT gs.id,g.slug,g.name,gs.slot_name,gs.save_version,gs.updated_at,JSON_EXTRACT(gs.save_data,"$.level") level,JSON_EXTRACT(gs.save_data,"$.score") score FROM game_saves gs JOIN games g ON g.id=gs.game_id WHERE gs.user_id=? ORDER BY gs.updated_at DESC');
        $s->execute([$uid]); return $s->fetchAll();
    }
    public function getSave(int $uid, int $gid, string $slot): ?array {
        $s = $this->db->prepare('SELECT id,slot_name,save_version,updated_at,save_data FROM game_saves WHERE user_id=? AND game_id=? AND slot_name=?');
        $s->execute([$uid, $gid, $slot]); $r = $s->fetch(); if (!$r) return null;
        $r['data'] = json_decode($r['save_data'], true); unset($r['save_data']); return $r;
    }
    /** Transaksi: save + statistik diperbarui bersamaan; hanya menyentuh game_id ini. */
    public function saveWithStats(int $uid, int $gid, string $slot, int $ver, string $json, array $d): void {
        $this->db->beginTransaction();
        try {
            $q = $this->db->prepare('SELECT save_data FROM game_saves WHERE user_id=? AND game_id=? AND slot_name=? FOR UPDATE'); $q->execute([$uid, $gid, $slot]); $old = $q->fetchColumn();
            $oldSecs = $old ? (int)(json_decode($old, true)['secs'] ?? 0) : 0;
            $this->db->prepare('INSERT INTO game_saves(user_id,game_id,slot_name,save_version,save_data) VALUES(?,?,?,?,?) ON DUPLICATE KEY UPDATE save_version=VALUES(save_version),save_data=VALUES(save_data)')->execute([$uid, $gid, $slot, $ver, $json]);
            $delta = max(0, min(3600, $d['secs'] - $oldSecs));
            $this->db->prepare('INSERT INTO game_statistics(user_id,game_id,total_play_seconds,games_played,best_score,current_level,last_played_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP())
                ON DUPLICATE KEY UPDATE total_play_seconds=total_play_seconds+VALUES(total_play_seconds),games_played=games_played+VALUES(games_played),best_score=GREATEST(best_score,VALUES(best_score)),current_level=VALUES(current_level),last_played_at=UTC_TIMESTAMP()')
                ->execute([$uid, $gid, $delta, $old ? 0 : 1, $d['score'], $d['level']]);
            if ($d['score'] > 0) $this->db->prepare("INSERT INTO leaderboard_scores(user_id,game_id,score,achieved_at) VALUES(?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE achieved_at=IF(VALUES(score)>score,UTC_TIMESTAMP(),achieved_at),score=GREATEST(score,VALUES(score))")->execute([$uid, $gid, $d['score']]);
            $this->db->commit();
        } catch (\Throwable $t) { $this->db->rollBack(); throw $t; }
    }
    public function deleteSave(int $uid, int $gid, int $id): bool { $s = $this->db->prepare('DELETE FROM game_saves WHERE id=? AND user_id=? AND game_id=?'); $s->execute([$id, $uid, $gid]); return $s->rowCount() > 0; }
    public function resetGame(int $uid, int $gid): void {
        $this->db->beginTransaction();
        try { foreach (['game_saves', 'game_statistics'] as $t) $this->db->prepare("DELETE FROM $t WHERE user_id=? AND game_id=?")->execute([$uid, $gid]); $this->db->commit(); }
        catch (\Throwable $e) { $this->db->rollBack(); throw $e; }
    }
    /** Daftar Play Store: semua game + status terpasang untuk pengguna ini. */
    public function store(int $uid): array {
        $s = $this->db->prepare('SELECT g.slug,g.name,g.genre,g.description,g.status,g.kind,g.size_bytes,(g.cover_name IS NOT NULL) has_cover,COALESCE(u.display_name,"INFIRO") dev,(i.user_id IS NOT NULL) installed,(g.owner_id=?) mine
            FROM games g LEFT JOIN users u ON u.id=g.owner_id LEFT JOIN user_game_installs i ON i.game_id=g.id AND i.user_id=? WHERE g.status<>"disabled" ORDER BY g.kind,g.id');
        $s->execute([$uid, $uid]); return $s->fetchAll();
    }
    public function install(int $uid, int $gid): void { $this->db->prepare('INSERT IGNORE INTO user_game_installs(user_id,game_id,version_code) SELECT ?,id,version_code FROM games WHERE id=?')->execute([$uid, $gid]); }
    public function uninstall(int $uid, int $gid): void { $this->db->prepare('DELETE FROM user_game_installs WHERE user_id=? AND game_id=?')->execute([$uid, $gid]); }
    public function isInstalled(int $uid, int $gid): bool { $s = $this->db->prepare('SELECT 1 FROM user_game_installs WHERE user_id=? AND game_id=?'); $s->execute([$uid, $gid]); return (bool)$s->fetch(); }
    public function createUpload(int $uid, string $slug, string $name, string $genre, string $desc, string $file, ?string $cover, int $size): void {
        $this->db->prepare("INSERT INTO games(slug,name,genre,description,status,owner_id,kind,file_name,cover_name,size_bytes) VALUES(?,?,?,?,'active',?,'upload',?,?,?)")->execute([$slug, $name, $genre, $desc, $uid, $file, $cover, $size]);
    }
    /** Data localStorage game unggahan, terpisah per pengguna + game. */
    public function storageGet(int $uid, int $gid): array {
        $s = $this->db->prepare('SELECT skey,sval FROM user_game_storage WHERE user_id=? AND game_id=?'); $s->execute([$uid, $gid]);
        return array_column($s->fetchAll(), 'sval', 'skey');
    }
    public function storageApply(int $uid, int $gid, array $items): void {
        $this->db->beginTransaction();
        try {
            foreach ($items as $k => $v) {
                if ($v === null) $this->db->prepare('DELETE FROM user_game_storage WHERE user_id=? AND game_id=? AND skey=?')->execute([$uid, $gid, (string)$k]);
                else $this->db->prepare('REPLACE INTO user_game_storage(user_id,game_id,skey,sval) VALUES(?,?,?,?)')->execute([$uid, $gid, (string)$k, $v]);
            }
            $c = $this->db->prepare('SELECT COUNT(*),COALESCE(SUM(LENGTH(sval)),0) FROM user_game_storage WHERE user_id=? AND game_id=?'); $c->execute([$uid, $gid]);
            [$n, $b] = $c->fetch(PDO::FETCH_NUM);
            if ($n > 1000 || $b > 4194304) throw new \OverflowException('quota');
            $this->db->commit();
        } catch (\Throwable $t) { $this->db->rollBack(); throw $t; }
    }
    /** Kompatibel dengan window.storage artifact Claude: personal (per akun+game) atau shared (semua pemain game). */
    public function kv(int $uid, int $gid, string $op, string $key, ?string $val, bool $shared): mixed {
        if ($shared) { $t = 'game_shared_storage'; $w = 'game_id=?'; $a = [$gid]; }
        else { $t = 'user_game_storage'; $w = 'user_id=? AND game_id=?'; $a = [$uid, $gid]; $key = 'st:' . $key; }
        if ($op === 'get') { $s = $this->db->prepare("SELECT sval FROM $t WHERE $w AND skey=?"); $s->execute([...$a, $key]); $v = $s->fetchColumn(); return $v === false ? null : $v; }
        if ($op === 'delete') { $this->db->prepare("DELETE FROM $t WHERE $w AND skey=?")->execute([...$a, $key]); return null; }
        if ($op === 'list') {
            $s = $this->db->prepare("SELECT skey FROM $t WHERE $w AND LEFT(skey,CHAR_LENGTH(?))=? ORDER BY skey LIMIT 1000"); $s->execute([...$a, $key, $key]);
            return array_map(fn($k) => $shared ? $k : substr($k, 3), $s->fetchAll(PDO::FETCH_COLUMN));
        }
        $this->db->beginTransaction();
        try {
            $this->db->prepare($shared ? 'REPLACE INTO game_shared_storage(game_id,skey,sval) VALUES(?,?,?)' : 'REPLACE INTO user_game_storage(user_id,game_id,skey,sval) VALUES(?,?,?,?)')->execute([...$a, $key, $val]);
            $c = $this->db->prepare("SELECT COUNT(*),COALESCE(SUM(LENGTH(sval)),0) FROM $t WHERE $w"); $c->execute($a); [$n, $b] = $c->fetch(PDO::FETCH_NUM);
            if ($n > ($shared ? 5000 : 1000) || $b > ($shared ? 8388608 : 4194304)) throw new \OverflowException('quota');
            $this->db->commit();
        } catch (\Throwable $t2) { $this->db->rollBack(); throw $t2; }
        return null;
    }
    public function deleteGame(int $gid): void { $this->db->prepare('DELETE FROM games WHERE id=?')->execute([$gid]); }
}
