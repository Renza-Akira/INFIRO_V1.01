<?php
namespace App\Repositories;
use PDO;
/** Semua query dibatasi user_id -> mencegah IDOR. */
class NoteRepository {
    public function __construct(private PDO $db) {}
    public function list(int $uid, string $q): array {
        $s = $this->db->prepare('SELECT id,title,content,updated_at FROM user_notes WHERE user_id=? AND (title LIKE ? OR content LIKE ?) ORDER BY updated_at DESC LIMIT 200');
        $like = '%' . addcslashes($q, '%_') . '%'; $s->execute([$uid, $like, $like]); return $s->fetchAll();
    }
    public function create(int $uid, string $t, string $c): array {
        $this->db->prepare('INSERT INTO user_notes(user_id,title,content) VALUES(?,?,?)')->execute([$uid, $t, $c]);
        $s = $this->db->prepare('SELECT id,title,content,updated_at FROM user_notes WHERE id=? AND user_id=?');
        $s->execute([$this->db->lastInsertId(), $uid]); return $s->fetch();
    }
    public function update(int $uid, int $id, string $t, string $c): bool {
        $s = $this->db->prepare('UPDATE user_notes SET title=?,content=? WHERE id=? AND user_id=?'); $s->execute([$t, $c, $id, $uid]); return $s->rowCount() > 0;
    }
    public function delete(int $uid, int $id): bool {
        $s = $this->db->prepare('DELETE FROM user_notes WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->rowCount() > 0;
    }
}
