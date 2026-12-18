<?php
namespace App\Repositories;
use PDO;
/** Profil kunci layar per perangkat: tiap akun yang pernah dipakai di browser ini punya PIN sendiri (hash). Kunci perangkat = sha256 cookie acak. */
class DeviceRepository {
    const MAX = 6; // profil terbanyak per perangkat; yang paling lama tidak dipakai dilepas otomatis
    public function __construct(private PDO $db) {}
    public function profiles(string $k): array {
        $s = $this->db->prepare('SELECT u.id,u.username,u.display_name,u.avatar_ver FROM device_profiles d JOIN users u ON u.id=d.user_id WHERE d.device_key=? AND d.hidden=0 ORDER BY d.last_used DESC LIMIT ' . self::MAX);
        $s->execute([$k]); return $s->fetchAll();
    }
    public function profile(string $k, int $uid): ?array {
        $s = $this->db->prepare('SELECT pin_hash, hidden, GREATEST(0, IFNULL(TIMESTAMPDIFF(SECOND, NOW(), locked_until), 0)) AS wait FROM device_profiles WHERE device_key=? AND user_id=?');
        $s->execute([$k, $uid]); return $s->fetch() ?: null;
    }
    public function save(string $k, int $uid, string $hash): void { // buat / ganti PIN, reset hitungan salah
        $this->db->prepare('INSERT INTO device_profiles(device_key,user_id,pin_hash) VALUES(?,?,?) ON DUPLICATE KEY UPDATE pin_hash=VALUES(pin_hash), fails=0, locked_until=NULL, hidden=0')->execute([$k, $uid, $hash]);
        $o = $this->db->prepare('SELECT id FROM device_profiles WHERE device_key=? AND hidden=0 ORDER BY last_used DESC LIMIT 100 OFFSET ' . self::MAX); $o->execute([$k]);
        foreach ($o->fetchAll(PDO::FETCH_COLUMN) as $id) $this->db->prepare('DELETE FROM device_profiles WHERE id=?')->execute([$id]);
    }
    public function touch(string $k, int $uid): void { $this->db->prepare('UPDATE device_profiles SET fails=0, locked_until=NULL, hidden=0, last_used=NOW() WHERE device_key=? AND user_id=?')->execute([$k, $uid]); }
    public function fail(string $k, int $uid): void { // 5 salah -> kunci 30 detik (tersimpan di DB, tidak bisa dilewati dengan ganti session)
        $this->db->prepare('UPDATE device_profiles SET locked_until=IF(fails+1>=5, NOW()+INTERVAL 30 SECOND, locked_until), fails=IF(fails+1>=5, 0, fails+1) WHERE device_key=? AND user_id=?')->execute([$k, $uid]);
    }
    /** Sembunyikan akun dari layar PIN perangkat ini. Akun & datanya TIDAK dihapus; muncul lagi setelah login dengan email/username + password. */
    public function hide(string $k, int $uid): bool {
        $s = $this->db->prepare('UPDATE device_profiles SET hidden=1 WHERE device_key=? AND user_id=?'); $s->execute([$k, $uid]); return $s->rowCount() > 0;
    }
    /** Ingat akun di perangkat ini (muncul di layar pilih pengguna). PIN-nya sendiri milik akun (users.pin_hash). */
    public function remember(string $k, int $uid): void {
        $this->db->prepare("INSERT INTO device_profiles(device_key,user_id,pin_hash) VALUES(?,?,'!') ON DUPLICATE KEY UPDATE hidden=0, last_used=NOW()")->execute([$k, $uid]);
        $o = $this->db->prepare('SELECT id FROM device_profiles WHERE device_key=? AND hidden=0 ORDER BY last_used DESC LIMIT 100 OFFSET ' . self::MAX); $o->execute([$k]);
        foreach ($o->fetchAll(PDO::FETCH_COLUMN) as $id) $this->db->prepare('DELETE FROM device_profiles WHERE id=?')->execute([$id]);
    }
}
