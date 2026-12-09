<?php
namespace App\Repositories;
use PDO;
/** Agenda kalender; waktu UTC, semua query dibatasi user_id. */
class EventRepository {
    public function __construct(private PDO $db) {}
    public function range(int $uid, string $a, string $b): array {
        $s = $this->db->prepare('SELECT id,title,description,start_at FROM user_events WHERE user_id=? AND start_at>=? AND start_at<? ORDER BY start_at');
        $s->execute([$uid, $a, $b]); return $s->fetchAll();
    }
    public function upcoming(int $uid): array {
        $s = $this->db->prepare('SELECT id,title,description,start_at FROM user_events WHERE user_id=? AND start_at BETWEEN UTC_TIMESTAMP() AND UTC_TIMESTAMP() + INTERVAL 15 MINUTE');
        $s->execute([$uid]); return $s->fetchAll();
    }
    public function create(int $uid, string $t, string $d, string $st): array {
        $this->db->prepare('INSERT INTO user_events(user_id,title,description,start_at) VALUES(?,?,?,?)')->execute([$uid, $t, $d, $st]);
        return ['id' => (int)$this->db->lastInsertId(), 'title' => $t, 'description' => $d, 'start_at' => $st];
    }
    public function update(int $uid, int $id, string $t, string $d, string $st): bool {
        $s = $this->db->prepare('UPDATE user_events SET title=?,description=?,start_at=? WHERE id=? AND user_id=?'); $s->execute([$t, $d, $st, $id, $uid]); return $s->rowCount() > 0;
    }
    public function delete(int $uid, int $id): bool {
        $s = $this->db->prepare('DELETE FROM user_events WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->rowCount() > 0;
    }
}
