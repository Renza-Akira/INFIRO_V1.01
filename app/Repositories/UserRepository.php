<?php
namespace App\Repositories;
use PDO;
class UserRepository {
    public function __construct(private PDO $db) {}
    public function findByLogin(string $l): ?array {
        $s = $this->db->prepare('SELECT * FROM users WHERE username=? OR email=? LIMIT 1');
        $s->execute([$l, $l]); return $s->fetch() ?: null;
    }
    public function find(int $id): ?array {
        $s = $this->db->prepare('SELECT * FROM users WHERE id=?'); $s->execute([$id]); return $s->fetch() ?: null;
    }
    public function exists(string $username, string $email): bool {
        $s = $this->db->prepare('SELECT 1 FROM users WHERE username=? OR email=?'); $s->execute([$username, $email]); return (bool)$s->fetch();
    }
    /** Transaksi: user + settings default dibuat bersamaan. */
    public function create(string $u, string $e, string $hash, string $name): int {
        $this->db->beginTransaction();
        try {
            $this->db->prepare('INSERT INTO users(username,email,password_hash,display_name) VALUES(?,?,?,?)')->execute([$u, $e, $hash, $name]);
            $id = (int)$this->db->lastInsertId();
            $this->db->prepare('INSERT INTO user_settings(user_id) VALUES(?)')->execute([$id]);
            $this->db->commit(); return $id;
        } catch (\Throwable $t) { $this->db->rollBack(); throw $t; }
    }
    public function touchLogin(int $id): void { $this->db->prepare('UPDATE users SET last_login_at=NOW() WHERE id=?')->execute([$id]); }
    public function log(?int $uid, bool $ok, string $ip, string $ua): void {
        $this->db->prepare('INSERT INTO login_history(user_id,success,ip_address,user_agent) VALUES(?,?,?,?)')->execute([$uid, (int)$ok, $ip, $ua]);
    }
    public function recentFailures(string $ip): int {
        $s = $this->db->prepare('SELECT COUNT(*) FROM login_history WHERE ip_address=? AND success=0 AND attempted_at > NOW() - INTERVAL 15 MINUTE');
        $s->execute([$ip]); return (int)$s->fetchColumn();
    }
    public function settings(int $uid): array {
        $s = $this->db->prepare('SELECT theme,wallpaper,dpi,icon_size,sound_enabled,animation_enabled,language,clock_offset,cal_theme FROM user_settings WHERE user_id=?');
        $s->execute([$uid]); return $s->fetch() ?: [];
    }
    public function saveSettings(int $uid, array $c): void {
        $this->db->prepare('UPDATE user_settings SET theme=:theme,wallpaper=:wallpaper,dpi=:dpi,icon_size=:icon_size,sound_enabled=:sound_enabled,animation_enabled=:animation_enabled,language=:language,clock_offset=:clock_offset,cal_theme=:cal_theme WHERE user_id=:uid')
            ->execute($c + ['uid' => $uid]);
    }
    public function emailTaken(string $e, int $exceptId): bool { $s = $this->db->prepare('SELECT 1 FROM users WHERE email=? AND id<>?'); $s->execute([$e, $exceptId]); return (bool)$s->fetch(); }
    public function updateProfile(int $id, string $name, string $email): void { $this->db->prepare('UPDATE users SET display_name=?,email=? WHERE id=?')->execute([$name, $email, $id]); }
    public function setPassword(int $id, string $hash): void { $this->db->prepare('UPDATE users SET password_hash=? WHERE id=?')->execute([$hash, $id]); }
    public function stats(int $uid): array {
        $s = $this->db->prepare('SELECT (SELECT COUNT(*) FROM game_statistics WHERE user_id=?) games_played,
            (SELECT COALESCE(SUM(total_play_seconds),0) FROM game_statistics WHERE user_id=?) play_seconds,
            (SELECT COUNT(*) FROM user_achievements WHERE user_id=?) achievements,
            (SELECT COALESCE(SUM(a.points),0) FROM user_achievements ua JOIN achievements a ON a.id=ua.achievement_id WHERE ua.user_id=?) points,
            (SELECT COALESCE(SUM(file_size),0) FROM user_files WHERE user_id=?) storage');
        $s->execute(array_fill(0, 5, $uid)); return $s->fetch();
    }
    public function recentLogins(int $uid): array { $s = $this->db->prepare('SELECT success,attempted_at,user_agent FROM login_history WHERE user_id=? ORDER BY id DESC LIMIT 5'); $s->execute([$uid]); return $s->fetchAll(); }
}
