<?php
namespace App\Games;
use App\Core\ApiException;
class SpaceDefenderValidator implements SaveValidatorInterface {
    public function version(): int { return 1; }
    public function validate(array $d): array {
        $ints = ['v' => [1, 1], 'level' => [1, 50], 'score' => [0, 30000], 'hp' => [0, 3], 'kills' => [0, 500], 'secs' => [0, 360000]];
        if (array_diff(array_keys($d), array_keys($ints)) || array_diff(array_keys($ints), array_keys($d))) throw new ApiException('Struktur save tidak valid', 422);
        foreach ($ints as $k => [$lo, $hi]) if (!is_int($d[$k]) || $d[$k] < $lo || $d[$k] > $hi) throw new ApiException("Nilai $k di luar rentang", 422);
        if ($d['kills'] > $d['level'] * 10) throw new ApiException('Jumlah kill tidak masuk akal', 422);
        if ($d['score'] > $d['kills'] * 10 + ($d['level'] - 1) * 50) throw new ApiException('Skor tidak masuk akal', 422);
        return $d;
    }
    public function earned(array $d): array {
        $c = [];
        if ($d['kills'] >= 1) $c[] = 'sd_first_kill';
        if ($d['level'] >= 3) $c[] = 'sd_wave3';
        if ($d['score'] >= 500) $c[] = 'sd_score_500';
        if ($d['level'] >= 5) $c[] = 'sd_survivor';
        return $c;
    }
}
