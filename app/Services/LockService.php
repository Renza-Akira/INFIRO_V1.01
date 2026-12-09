<?php

namespace App\Services;

use App\Core\ApiException;
use App\Repositories\{UserRepository, NotificationRepository};

/** Kunci layar tablet milik masing-masing akun: PIN 4-6 angka, disimpan sebagai hash di users.lock_hash. */
class LockService
{
    const MAX_FAIL = 5; // PIN salah beruntun per akun sebelum dikunci sementara
    const WAIT = 30;    // detik (disimpan di database, jadi tidak bisa dilewati dengan menghapus cookie)
    public function __construct(private UserRepository $users, private NotificationRepository $notif) {}
    /** Aturan PIN baru: 4-6 angka + konfirmasi sama. Mengembalikan hash. */
    public function hashNew(string $pin, string $pin2): string
    {
        if (!preg_match('/^\d{4,6}$/', $pin)) throw new ApiException('PIN harus 4-6 angka', 422);
        if ($pin !== $pin2) throw new ApiException('Konfirmasi PIN tidak sama', 422);
        return password_hash($pin, PASSWORD_DEFAULT);
    }
    public function profiles(): array
    {
        return $this->users->lockProfiles();
    }
    /** Buka kunci layar milik $uid. Mengembalikan baris akun bila PIN benar. */
    public function unlock(int $uid, string $pin): array
    {
        $row = $this->users->lockState($uid);
        if (!$row || $row['lock_hash'] === null) throw new ApiException('Profil tidak ditemukan', 404);
        $this->assertNotWaiting($row);
        if (!password_verify($pin, (string)$row['lock_hash'])) {
            $this->registerFail($row);
            throw new ApiException('PIN salah', 401);
        }
        $this->users->lockReset($uid);
        return $row;
    }
    /** Ganti PIN kunci layar milik akun yang sedang login (Settings > Ganti Password Tab). */
    public function change(int $uid, array $d): void
    {
        $row = $this->users->lockState($uid);
        if (!$row) throw new ApiException('Akun tidak ditemukan', 404);
        $cur = (string)($d['current'] ?? '');
        $new = (string)($d['new'] ?? '');
        if ($row['lock_hash'] !== null) {
            $this->assertNotWaiting($row);
            if (!password_verify($cur, (string)$row['lock_hash'])) {
                $this->registerFail($row);
                throw new ApiException('PIN saat ini salah', 403);
            }
        }
        $hash = $this->hashNew($new, (string)($d['new2'] ?? ''));
        if ($cur === $new) throw new ApiException('PIN baru harus berbeda dari PIN saat ini', 422);
        $this->users->setLock($uid, $hash);
        $this->notif->add($uid, 'account', 'PIN kunci layar diubah', 'PIN kunci layar tablet Anda baru saja diubah.');
    }
    private function assertNotWaiting(array $row): void
    {
        if ((int)$row['wait_s'] > 0) throw new ApiException('Terlalu banyak percobaan. Tunggu ' . (int)$row['wait_s'] . ' detik', 429);
    }
    private function registerFail(array $row): void
    {
        $f = (int)$row['lock_fail'] + 1;
        if ($f >= self::MAX_FAIL) $this->users->lockSetFail((int)$row['id'], 0, self::WAIT);
        else $this->users->lockSetFail((int)$row['id'], $f, 0);
    }
}
