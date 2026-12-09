<?php
namespace App\Games;
use App\Core\ApiException;
class PuzzleBlocksValidator implements SaveValidatorInterface {
    public function version(): int { return 1; }
    public function validate(array $d): array {
        $ints = ['v' => [1, 1], 'level' => [1, 10], 'score' => [0, 50000], 'lines' => [0, 5000], 'moves' => [0, 3000], 'secs' => [0, 360000]];
        $keys = array_merge(array_keys($ints), ['board']);
        if (array_diff(array_keys($d), $keys) || array_diff($keys, array_keys($d))) throw new ApiException('Struktur save tidak valid', 422);
        foreach ($ints as $k => [$lo, $hi]) if (!is_int($d[$k]) || $d[$k] < $lo || $d[$k] > $hi) throw new ApiException("Nilai $k di luar rentang", 422);
        if (!is_string($d['board']) || !preg_match('/^[01]{64}$/', $d['board'])) throw new ApiException('Papan tidak valid', 422);
        if ($d['level'] !== min(10, 1 + intdiv($d['score'], 200))) throw new ApiException('Level tidak sesuai skor', 422);
        if ($d['score'] > $d['moves'] * 5 + $d['lines'] * 10 || $d['lines'] > $d['moves'] * 6) throw new ApiException('Skor tidak masuk akal', 422);
        return $d;
    }
    public function earned(array $d): array {
        $c = [];
        if ($d['lines'] >= 1) $c[] = 'pb_first_line';
        if ($d['lines'] >= 10) $c[] = 'pb_lines10';
        if ($d['score'] >= 500) $c[] = 'pb_score_500';
        if ($d['level'] >= 5) $c[] = 'pb_level5';
        if ($d['level'] >= 10) $c[] = 'pb_master';
        return $c;
    }
}
