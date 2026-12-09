<?php
namespace App\Games;
use App\Core\ApiException;
class DungeonExplorerValidator implements SaveValidatorInterface {
    public function version(): int { return 1; }
    public function validate(array $d): array {
        $ints = ['v' => [1, 1], 'level' => [1, 2], 'x' => [1, 13], 'y' => [1, 7], 'hp' => [0, 5], 'keys' => [0, 2], 'gold' => [0, 20], 'kills' => [0, 12], 'score' => [0, 2000], 'secs' => [0, 360000]];
        $arrs = ['taken', 'opened', 'dead'];
        $keys = array_merge(array_keys($ints), $arrs);
        if (array_diff(array_keys($d), $keys) || array_diff($keys, array_keys($d))) throw new ApiException('Struktur save tidak valid', 422);
        foreach ($ints as $k => [$lo, $hi]) if (!is_int($d[$k]) || $d[$k] < $lo || $d[$k] > $hi) throw new ApiException("Nilai $k di luar rentang", 422);
        foreach ($arrs as $a) {
            if (!is_array($d[$a]) || count($d[$a]) > 40) throw new ApiException('Data peta tidak valid', 422);
            foreach ($d[$a] as $c) if (!is_int($c) || $c < 0 || $c > 134) throw new ApiException('Data peta tidak valid', 422);
        }
        if ($d['score'] > $d['gold'] * 10 + $d['kills'] * 20 + $d['level'] * 100) throw new ApiException('Skor tidak masuk akal', 422);
        return $d;
    }
    public function earned(array $d): array {
        $c = [];
        if ($d['gold'] >= 1) $c[] = 'dg_first_treasure';
        if ($d['kills'] >= 3) $c[] = 'dg_slayer';
        if ($d['level'] >= 2) $c[] = 'dg_level2';
        if ($d['score'] - $d['gold'] * 10 - $d['kills'] * 20 >= 200) $c[] = 'dg_champion';
        return $c;
    }
}
