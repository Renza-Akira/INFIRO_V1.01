<?php
namespace App\Services;
use App\Core\ApiException;
use App\Games\SaveValidatorInterface;
use App\Repositories\GameRepository;
class GameSaveService {
    /** @param array<string,SaveValidatorInterface> $validators slug => validator */
    public function __construct(private GameRepository $repo, private array $validators, private AchievementService $ach) {}
    private function game(string $slug): array {
        $g = $this->repo->bySlug($slug);
        if (!$g || $g['status'] === 'disabled') throw new ApiException('Game tidak ditemukan', 404);
        return $g;
    }
    private function active(string $slug, int $uid): array {
        $g = $this->game($slug);
        if ($g['status'] !== 'active' || !isset($this->validators[$slug])) throw new ApiException('Game belum tersedia', 404);
        if (!$this->repo->isInstalled($uid, (int)$g['id'])) throw new ApiException('Game belum diunduh dari Play Store', 403);
        return $g;
    }
    private function slot(string $s): string { if (!preg_match('/^[a-z0-9_]{1,20}$/', $s)) throw new ApiException('Nama slot tidak valid', 422); return $s; }
    public function load(int $uid, string $slug, string $slot): array {
        $g = $this->active($slug, $uid); $r = $this->repo->getSave($uid, (int)$g['id'], $this->slot($slot));
        if (!$r) throw new ApiException('Belum ada save', 404); return $r;
    }
    public function save(int $uid, string $slug, string $slot, int $ver, mixed $data): array {
        $g = $this->active($slug, $uid); $v = $this->validators[$slug];
        if (!is_array($data)) throw new ApiException('Data save harus berupa objek', 422);
        if ($ver !== $v->version()) throw new ApiException('Versi save tidak didukung', 422);
        $clean = $v->validate($data); $json = json_encode($clean);
        if (strlen($json) > 4096) throw new ApiException('Data save terlalu besar', 413);
        $this->repo->saveWithStats($uid, (int)$g['id'], $this->slot($slot), $ver, $json, $clean);
        $unlocked = $this->ach->award($uid, (int)$g['id'], $v->earned($clean));
        return ['ok' => true, 'saved_at' => gmdate('Y-m-d H:i:s'), 'unlocked' => $unlocked];
    }
    public function deleteSave(int $uid, string $slug, int $id): void {
        if (!$this->repo->deleteSave($uid, (int)$this->game($slug)['id'], $id)) throw new ApiException('Save tidak ditemukan', 404);
    }
    public function reset(int $uid, string $slug): void { $this->repo->resetGame($uid, (int)$this->game($slug)['id']); }
}
