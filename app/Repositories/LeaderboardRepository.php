<?php
namespace App\Repositories;
use PDO;
/** Hanya display_name, skor, game, waktu yang dikeluarkan (tanpa email/data pribadi). */
class LeaderboardRepository {
    const PER_PAGE = 10;
    public function __construct(private PDO $db) {}
    public function page(?string $slug, int $page, int $uid): array {
        $c = $this->db->prepare('SELECT COUNT(*) FROM leaderboard_scores l JOIN games g ON g.id=l.game_id WHERE (? IS NULL OR g.slug=?)'); $c->execute([$slug, $slug]);
        $off = ($page - 1) * self::PER_PAGE; $lim = self::PER_PAGE;
        $s = $this->db->prepare("SELECT u.display_name,g.name game,l.score,l.achieved_at,(l.user_id=?) mine FROM leaderboard_scores l JOIN users u ON u.id=l.user_id JOIN games g ON g.id=l.game_id WHERE (? IS NULL OR g.slug=?) ORDER BY l.score DESC,l.achieved_at ASC LIMIT $lim OFFSET $off");
        $s->execute([$uid, $slug, $slug]); $rows = $s->fetchAll();
        foreach ($rows as $i => &$r) { $r['rank'] = $off + $i + 1; $r['mine'] = (bool)$r['mine']; }
        return ['rows' => $rows, 'total' => (int)$c->fetchColumn(), 'per_page' => self::PER_PAGE, 'page' => $page];
    }
}
