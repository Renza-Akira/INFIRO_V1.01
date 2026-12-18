<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\{UserRepository,NotificationRepository};
class AuthService {
    public function __construct(private UserRepository $users, private NotificationRepository $notif) {}
    public function publicUser(array $u): array {
        return array_intersect_key($u, array_flip(['id','username','email','display_name','created_at','last_login_at','avatar_ver','role']));
    }
    public function register(array $d): array {
        $u = trim((string)($d['username'] ?? '')); $e = strtolower(trim((string)($d['email'] ?? '')));
        $p = (string)($d['password'] ?? ''); $n = safe_text((string)($d['display_name'] ?? ''), 50, 'Nama tampilan');
        if (!preg_match('/^[A-Za-z0-9_]{3,30}$/', $u)) throw new ApiException('Username 3-30 karakter (huruf, angka, _)', 422);
        $cf = is_file(__DIR__ . '/../../config/cloud.php') ? (array)require __DIR__ . '/../../config/cloud.php' : [];
        $adm = array_map('strtolower', (array)($cf['admin_usernames'] ?? []));
        if (preg_match('/^(admin\w*|administrator|root|system|support|moderator|infiro\w*|staff|official)$/i', $u) && !in_array(strtolower($u), $adm, true)) throw new ApiException('Username ini dicadangkan. Pilih username lain.', 422); // cegah peniruan admin/sistem
        if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 120) throw new ApiException('Email tidak valid', 422);
        if (strlen($p) < 8 || strlen($p) > 200) throw new ApiException('Password 8-200 karakter', 422);
        if ($p !== (string)($d['password2'] ?? '')) throw new ApiException('Konfirmasi password tidak sama', 422);
        if (empty($d['agree'])) throw new ApiException('Anda harus menyetujui aturan penggunaan', 422);
        if ($this->users->exists($u, $e)) throw new ApiException('Username atau email sudah terdaftar', 409);
        $id = $this->users->create($u, $e, password_hash($p, PASSWORD_DEFAULT), $n);
        $this->notif->add($id, 'system', 'Selamat datang di GameTab OS', 'Akun Anda berhasil dibuat.');
        return $this->publicUser($this->users->find($id));
    }
    public function updateProfile(int $uid, array $d): array {
        $u = $this->users->find($uid);
        $n = safe_text((string)($d['display_name'] ?? $u['display_name']), 50, 'Nama tampilan'); $e = strtolower(trim((string)($d['email'] ?? $u['email'])));
        if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 120) throw new ApiException('Email tidak valid', 422);
        if ($e !== $u['email'] && $this->users->emailTaken($e, $uid)) throw new ApiException('Email sudah dipakai akun lain', 409);
        $this->users->updateProfile($uid, $n, $e); return $this->publicUser($this->users->find($uid));
    }
    public function changePassword(int $uid, array $d): void {
        $u = $this->users->find($uid); $p = (string)($d['new'] ?? '');
        $sa = $this->users->social($uid); // akun cepat belum punya password: boleh langsung membuat
        if (!($sa && !$sa['has_password']) && !password_verify((string)($d['current'] ?? ''), $u['password_hash'])) throw new ApiException('Password saat ini salah', 403);
        if (strlen($p) < 8 || strlen($p) > 200) throw new ApiException('Password baru 8-200 karakter', 422);
        if ($p !== (string)($d['new2'] ?? '')) throw new ApiException('Konfirmasi password tidak sama', 422);
        $this->users->setPassword($uid, password_hash($p, PASSWORD_DEFAULT)); session_regenerate_id(true);
        $this->users->markPassword($uid);
        $this->notif->add($uid, 'account', 'Password diubah', 'Password akun Anda baru saja diubah.');
    }
    /** Verifikasi password akun (dipakai "Lupa PIN"): dibatasi per IP & dicatat seperti login. */
    public function verifyPassword(int $uid, string $pw, string $ip, string $ua): void {
        if ($this->users->recentFailures($ip) >= 5) throw new ApiException('Terlalu banyak percobaan gagal. Coba lagi dalam ' . $this->users->minutesLeft($ip) . ' menit.', 429);
        $u = $this->users->find($uid);
        if (!$u || !password_verify($pw, $u['password_hash'])) { $this->users->log($uid, false, $ip, $ua); throw new ApiException('Password akun salah', 403); }
    }
    /** Akun cepat tanpa password. Email TIDAK diverifikasi, jadi hanya perangkat pembuatnya yang boleh masuk lagi. */
    public function quick(array $d, string $dk, string $ip, string $ua): array {
        $e = strtolower(trim((string)($d['email'] ?? ''))); $p = (string)($d['provider'] ?? '');
        if (!in_array($p, ['google', 'facebook', 'microsoft'], true)) throw new ApiException('Pilihan login tidak dikenal', 422);
        if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 120) throw new ApiException('Email tidak valid', 422);
        if ($dk === '') throw new ApiException('Perangkat tidak dikenali, muat ulang halaman', 400);
        $u = $this->users->findByLogin($e);
        if ($u) {
            $sa = $this->users->social((int)$u['id']);
            if (!$sa || $sa['has_password'] || !hash_equals($sa['device_key'], $dk)) throw new ApiException('Email sudah terdaftar. Silakan login dengan password.', 409);
            $id = (int)$u['id'];
        } else {
            if ($this->users->socialCount($dk) >= 5) throw new ApiException('Batas akun cepat di perangkat ini tercapai', 429);
            $local = explode('@', $e)[0];
            $base = substr(preg_replace('/[^A-Za-z0-9_]/', '', $local), 0, 20) ?: 'user';
            $name = $base; while (strlen($name) < 3 || $this->users->findByLogin($name)) $name = $base . random_int(100, 99999);
            $nice = mb_substr(ucwords(trim(preg_replace('/[._\-+0-9]+/', ' ', $local))) ?: $name, 0, 50);
            $id = $this->users->create($name, $e, password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT), $nice);
            $this->users->addSocial($id, $p, $dk);
            $this->notif->add($id, 'system', 'Selamat datang di INFIRO', 'Nama bisa diubah di Profil.');
        }
        session_regenerate_id(true);
        $_SESSION['uid'] = $id; $_SESSION['csrf'] = bin2hex(random_bytes(16));
        $this->users->touchLogin($id); $this->users->log($id, true, $ip, $ua);
        return $this->publicUser($this->users->find($id));
    }
    public function login(string $login, string $pw, string $ip, string $ua): array {
        if ($this->users->recentFailures($ip) >= 5) throw new ApiException('Terlalu banyak percobaan gagal. Coba lagi dalam ' . $this->users->minutesLeft($ip) . ' menit.', 429);
        $u = $this->users->findByLogin(trim($login));
        if (strlen($pw) > 200) throw new ApiException('Username/email atau password salah', 401);
        if (!$u) password_verify($pw, '$2y$10$usesomesillystringforsaltoOeG5dTq0W3o8m4YQhXQ1eQ4zq2vS'); // samakan waktu respons agar username tidak bisa ditebak
        if (!$u || !password_verify($pw, $u['password_hash'])) {
            $this->users->log($u['id'] ?? null, false, $ip, $ua);
            throw new ApiException('Username/email atau password salah', 401);
        }
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$u['id']; $_SESSION['csrf'] = bin2hex(random_bytes(16));
        $this->users->touchLogin((int)$u['id']); $this->users->log((int)$u['id'], true, $ip, $ua);
        return $this->publicUser($u); // last_login_at = login sebelumnya
    }
}
