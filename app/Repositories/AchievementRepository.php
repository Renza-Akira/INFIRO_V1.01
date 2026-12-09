<?php
namespace App\Repositories;
use PDO;
class AchievementRepository {
    public function __construct(private PDO $db) {}
    /** Buka pencapaian (idempoten). Mengembalikan nama jika BARU terbuka, null jika sudah pernah. */
    public function unlock(int $uid, int $gid, string $code): ?string {
        $s = $this->db->prepare('INSERT IGNORE INTO user_achievements(user_id,achievement_id) SELECT ?,id FROM achievements WHERE game_id=? AND code=?');
        $s->execute([$uid, $gid, $code]); if ($s->rowCount() !== 1) return null;
        $q = $this->db->prepare('SELECT name FROM achievements WHERE game_id=? AND code=?'); $q->execute([$gid, $code]); return $q->fetchColumn() ?: null;
    }
    public function listFor(int $uid): array {
        $s = $this->db->prepare('SELECT a.name,a.description,a.points,g.name game,ua.unlocked_at FROM achievements a JOIN games g ON g.id=a.game_id LEFT JOIN user_achievements ua ON ua.achievement_id=a.id AND ua.user_id=? ORDER BY a.game_id,a.points');
        $s->execute([$uid]); return $s->fetchAll();
    }
}
