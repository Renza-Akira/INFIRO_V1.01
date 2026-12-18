<?php
namespace App\Repositories;
use PDO;
/** Metadata file; semua query dibatasi user_id (anti-IDOR). */
class FileRepository {
    public function __construct(private PDO $db) {}
    public function list(int $uid, ?string $cat): array {
        $s = $this->db->prepare("SELECT id,original_name,stored_name,mime_type,file_size,category,created_at FROM user_files WHERE user_id=? AND (? IS NULL OR category=? OR (?='media' AND category IN ('photo','video'))) ORDER BY created_at DESC,id DESC LIMIT 500");
        $s->execute([$uid, $cat, $cat, $cat]); return $s->fetchAll();
    }
    public function get(int $uid, int $id): ?array {
        $s = $this->db->prepare('SELECT * FROM user_files WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->fetch() ?: null;
    }
    public function usage(int $uid): int {
        $s = $this->db->prepare('SELECT COALESCE(SUM(file_size),0) FROM user_files WHERE user_id=?'); $s->execute([$uid]); return (int)$s->fetchColumn();
    }
    public function add(int $uid, string $orig, string $stored, string $mime, int $size, string $cat): array {
        $this->db->prepare('INSERT INTO user_files(user_id,original_name,stored_name,mime_type,file_size,category) VALUES(?,?,?,?,?,?)')->execute([$uid, $orig, $stored, $mime, $size, $cat]);
        return $this->get($uid, (int)$this->db->lastInsertId());
    }
    public function delete(int $uid, int $id): void { $this->db->prepare('DELETE FROM user_files WHERE id=? AND user_id=?')->execute([$id, $uid]); }
}
