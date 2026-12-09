<?php
namespace App\Repositories;
use PDO;
/** Proyek Game Studio; kepemilikan selalu dicek lewat user_id. */
class ProjectRepository {
    public function __construct(private PDO $db) {}
    public function list(int $uid): array {
        $s = $this->db->prepare('SELECT p.id,p.project_name,p.description,p.status,p.created_at,p.updated_at,
            (SELECT COUNT(*) FROM game_project_versions v WHERE v.project_id=p.id) version_count,
            (SELECT version_number FROM game_project_versions v WHERE v.project_id=p.id ORDER BY v.id DESC LIMIT 1) latest_version
            FROM game_projects p WHERE p.user_id=? ORDER BY p.updated_at DESC'); $s->execute([$uid]); return $s->fetchAll();
    }
    public function find(int $uid, int $id): ?array { $s = $this->db->prepare('SELECT * FROM game_projects WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->fetch() ?: null; }
    public function create(int $uid, string $n, string $d, string $st, string $nt): array {
        $this->db->prepare('INSERT INTO game_projects(user_id,project_name,description,status,dev_notes) VALUES(?,?,?,?,?)')->execute([$uid, $n, $d, $st, $nt]);
        return $this->find($uid, (int)$this->db->lastInsertId());
    }
    public function update(int $uid, int $id, string $n, string $d, string $st, string $nt): bool {
        $s = $this->db->prepare('UPDATE game_projects SET project_name=?,description=?,status=?,dev_notes=? WHERE id=? AND user_id=?'); $s->execute([$n, $d, $st, $nt, $id, $uid]); return $s->rowCount() > 0;
    }
    public function delete(int $uid, int $id): bool { $s = $this->db->prepare('DELETE FROM game_projects WHERE id=? AND user_id=?'); $s->execute([$id, $uid]); return $s->rowCount() > 0; }
    public function versions(int $pid): array { $s = $this->db->prepare('SELECT id,version_number,notes,created_at FROM game_project_versions WHERE project_id=? ORDER BY id DESC'); $s->execute([$pid]); return $s->fetchAll(); }
    public function addVersion(int $pid, string $v, string $notes): void {
        $this->db->prepare('INSERT INTO game_project_versions(project_id,version_number,notes) VALUES(?,?,?)')->execute([$pid, $v, $notes]);
        $this->db->prepare('UPDATE game_projects SET updated_at=CURRENT_TIMESTAMP WHERE id=?')->execute([$pid]);
    }
    public function deleteVersion(int $pid, int $vid): bool { $s = $this->db->prepare('DELETE FROM game_project_versions WHERE id=? AND project_id=?'); $s->execute([$vid, $pid]); return $s->rowCount() > 0; }
}
