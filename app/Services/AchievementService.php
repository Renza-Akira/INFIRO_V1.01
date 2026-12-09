<?php
namespace App\Services;
use App\Repositories\{AchievementRepository,NotificationRepository};
class AchievementService {
    public function __construct(private AchievementRepository $repo, private NotificationRepository $notif) {}
    /** @return string[] nama pencapaian yang baru terbuka (juga dikirim sebagai notifikasi) */
    public function award(int $uid, int $gid, array $codes): array {
        $new = [];
        foreach ($codes as $c) if (($n = $this->repo->unlock($uid, $gid, $c)) !== null) { $new[] = $n; $this->notif->add($uid, 'achievement', 'Pencapaian terbuka', $n); }
        return $new;
    }
}
