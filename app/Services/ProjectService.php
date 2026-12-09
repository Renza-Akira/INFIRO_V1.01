<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\ProjectRepository;
class ProjectService {
    const STATUS = ['planning', 'development', 'released'];
    public function __construct(private ProjectRepository $repo) {}
    private function fields(array $d): array {
        $n = trim((string)($d['project_name'] ?? '')); $ds = trim((string)($d['description'] ?? '')); $st = (string)($d['status'] ?? 'planning'); $nt = (string)($d['dev_notes'] ?? '');
        if ($n === '' || mb_strlen($n) > 60) throw new ApiException('Nama proyek 1-60 karakter', 422);
        if (mb_strlen($ds) > 255) throw new ApiException('Deskripsi maksimal 255 karakter', 422);
        if (!in_array($st, self::STATUS, true)) throw new ApiException('Status proyek tidak valid', 422);
        if (mb_strlen($nt) > 5000) throw new ApiException('Catatan maksimal 5000 karakter', 422);
        return [$n, $ds, $st, $nt];
    }
    private function own(int $uid, int $id): array { return $this->repo->find($uid, $id) ?? throw new ApiException('Proyek tidak ditemukan', 404); }
    public function list(int $uid): array { return $this->repo->list($uid); }
    public function create(int $uid, array $d): array { return $this->repo->create($uid, ...$this->fields($d)); }
    public function update(int $uid, int $id, array $d): void { if (!$this->repo->update($uid, $id, ...$this->fields($d))) throw new ApiException('Proyek tidak ditemukan', 404); }
    public function delete(int $uid, int $id): void { if (!$this->repo->delete($uid, $id)) throw new ApiException('Proyek tidak ditemukan', 404); }
    public function detail(int $uid, int $id): array { $p = $this->own($uid, $id); return ['project' => $p, 'versions' => $this->repo->versions($id)]; }
    public function addVersion(int $uid, int $id, array $d): bool {
        $this->own($uid, $id); $v = trim((string)($d['version_number'] ?? '')); $n = trim((string)($d['notes'] ?? ''));
        if (!preg_match('/^[0-9A-Za-z.\-]{1,20}$/', $v)) throw new ApiException('Nomor versi 1-20 karakter (huruf, angka, titik, minus)', 422);
        if (mb_strlen($n) > 1000) throw new ApiException('Catatan rilis maksimal 1000 karakter', 422);
        try { $this->repo->addVersion($id, $v, $n); } catch (\PDOException $e) { if (($e->errorInfo[1] ?? 0) === 1062) throw new ApiException('Nomor versi sudah ada', 409); throw $e; }
        return true;
    }
    public function deleteVersion(int $uid, int $id, int $vid): void { $this->own($uid, $id); if (!$this->repo->deleteVersion($id, $vid)) throw new ApiException('Versi tidak ditemukan', 404); }
}
