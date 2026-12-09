<?php
namespace App\Games;
use App\Core\ApiException;
class PixelQuestValidator implements SaveValidatorInterface {
    public function version(): int { return 1; }
    public function validate(array $d): array {
        $ints = ['v' => [1, 1], 'level' => [1, 2], 'x' => [1, 13], 'y' => [1, 7], 'coins' => [0, 50], 'score' => [0, 2000], 'hp' => [1, 3], 'secs' => [0, 360000]];
        $keys = array_merge(array_keys($ints), ['collected']);
        if (array_diff(array_keys($d), $keys) || array_diff($keys, array_keys($d))) throw new ApiException('Struktur save tidak valid', 422);
        foreach ($ints as $k => [$lo, $hi]) if (!is_int($d[$k]) || $d[$k] < $lo || $d[$k] > $hi) throw new ApiException("Nilai $k di luar rentang", 422);
        if (!is_array($d['collected']) || count($d['collected']) > 30) throw new ApiException('Data item tidak valid', 422);
        foreach ($d['collected'] as $c) if (!is_int($c) || $c < 0 || $c > 134) throw new ApiException('Data item tidak valid', 422);
        if ($d['score'] > $d['coins'] * 10 + $d['level'] * 100) throw new ApiException('Skor tidak masuk akal', 422); // verifikasi sisi server
        return $d;
    }
    public function earned(array $d): array {
        $c = [];
        if ($d['coins'] >= 1) $c[] = 'pq_first_coin';
        if ($d['coins'] >= 10) $c[] = 'pq_collector';
        if ($d['level'] >= 2) $c[] = 'pq_level2';
        if ($d['score'] >= 100) $c[] = 'pq_score_100';
        if ($d['score'] - $d['coins'] * 10 >= 200) $c[] = 'pq_champion'; // 2 level selesai = +200 di luar koin
        return $c;
    }
}
