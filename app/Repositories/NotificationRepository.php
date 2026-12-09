<?php
namespace App\Repositories;
use PDO;
class NotificationRepository {
    public function __construct(private PDO $db) {}
    public function add(int $uid, string $type, string $title, string $msg): void {
        $this->db->prepare('INSERT INTO notifications(user_id,type,title,message) VALUES(?,?,?,?)')->execute([$uid, $type, $title, $msg]);
    }
    public function list(int $uid): array {
        $s = $this->db->prepare('SELECT id,type,title,message,read_at,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 100');
        $s->execute([$uid]); return $s->fetchAll();
    }
    public function markRead(int $uid, int $id): bool {
        $s = $this->db->prepare('UPDATE notifications SET read_at=COALESCE(read_at,NOW()) WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->rowCount() > 0;
    }
}
