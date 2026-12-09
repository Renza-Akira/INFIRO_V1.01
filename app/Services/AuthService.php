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
        $p = (string)($d['password'] ?? ''); $n = trim((string)($d['display_name'] ?? ''));
        if (!preg_match('/^[A-Za-z0-9_]{3,30}$/', $u)) throw new ApiException('Username 3-30 karakter (huruf, angka, _)', 422);
        if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 120) throw new ApiException('Email tidak valid', 422);
        if (strlen($p) < 8) throw new ApiException('Password minimal 8 karakter', 422);
        if ($p !== (string)($d['password2'] ?? '')) throw new ApiException('Konfirmasi password tidak sama', 422);
        if ($n === '' || mb_strlen($n) > 50) throw new ApiException('Nama tampilan 1-50 karakter', 422);
        if (empty($d['agree'])) throw new ApiException('Anda harus menyetujui aturan penggunaan', 422);
        if ($this->users->exists($u, $e)) throw new ApiException('Username atau email sudah terdaftar', 409);
        $id = $this->users->create($u, $e, password_hash($p, PASSWORD_DEFAULT), $n);
        $this->notif->add($id, 'system', 'Selamat datang di GameTab OS', 'Akun Anda berhasil dibuat.');
        return $this->publicUser($this->users->find($id));
    }
    public function updateProfile(int $uid, array $d): array {
        $u = $this->users->find($uid);
        $n = trim((string)($d['display_name'] ?? $u['display_name'])); $e = strtolower(trim((string)($d['email'] ?? $u['email'])));
        if ($n === '' || mb_strlen($n) > 50) throw new ApiException('Nama tampilan 1-50 karakter', 422);
        if (!filter_var($e, FILTER_VALIDATE_EMAIL) || strlen($e) > 120) throw new ApiException('Email tidak valid', 422);
        if ($e !== $u['email'] && $this->users->emailTaken($e, $uid)) throw new ApiException('Email sudah dipakai akun lain', 409);
        $this->users->updateProfile($uid, $n, $e); return $this->publicUser($this->users->find($uid));
    }
    public function changePassword(int $uid, array $d): void {
        $u = $this->users->find($uid); $p = (string)($d['new'] ?? '');
        if (!password_verify((string)($d['current'] ?? ''), $u['password_hash'])) throw new ApiException('Password saat ini salah', 403);
        if (strlen($p) < 8) throw new ApiException('Password baru minimal 8 karakter', 422);
        if ($p !== (string)($d['new2'] ?? '')) throw new ApiException('Konfirmasi password tidak sama', 422);
        $this->users->setPassword($uid, password_hash($p, PASSWORD_DEFAULT)); session_regenerate_id(true);
        $this->notif->add($uid, 'account', 'Password diubah', 'Password akun Anda baru saja diubah.');
    }
    /** Verifikasi password akun (dipakai "Lupa PIN"): dibatasi per IP & dicatat seperti login. */
    public function verifyPassword(int $uid, string $pw, string $ip, string $ua): void {
        if ($this->users->recentFailures($ip) >= 5) throw new ApiException('Terlalu banyak percobaan. Coba lagi dalam 15 menit.', 429);
        $u = $this->users->find($uid);
        if (!$u || !password_verify($pw, $u['password_hash'])) { $this->users->log($uid, false, $ip, $ua); throw new ApiException('Password akun salah', 403); }
    }
    public function login(string $login, string $pw, string $ip, string $ua): array {
        if ($this->users->recentFailures($ip) >= 5) throw new ApiException('Terlalu banyak percobaan. Coba lagi dalam 15 menit.', 429);
        $u = $this->users->findByLogin(trim($login));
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
