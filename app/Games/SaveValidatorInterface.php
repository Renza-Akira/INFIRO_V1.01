<?php
namespace App\Games;
/** Kontrak validator save per game (polymorphism): tiap game punya aturan sendiri. */
interface SaveValidatorInterface {
    public function version(): int;
    public function validate(array $data): array;
    /** Kode pencapaian yang terpenuhi oleh data save yang sudah tervalidasi. */
    public function earned(array $data): array;
}
