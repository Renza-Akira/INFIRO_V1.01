<?php

namespace App\Core;

use PDO;

/** Memasang/menyesuaikan skema otomatis (aman diulang) agar pengguna tidak perlu impor SQL manual. */
final class Installer
{
    const VERSION = 25;
    public static function ensure(PDO $db): void
    {
        if (($_SESSION['schema_v'] ?? 0) >= self::VERSION) return;
        $has = $db->query("SHOW TABLES LIKE 'schema_meta'")->fetchColumn();
        $v = $has ? (int)$db->query('SELECT version FROM schema_meta LIMIT 1')->fetchColumn() : 0;
        if ($v < self::VERSION) {
            $sql = (string)file_get_contents(__DIR__ . '/../../database/schema.sql');
            foreach (preg_split('/;\s*\n/', $sql) as $st) {
                $st = trim($st);
                if ($st === '' || preg_match('/^(CREATE DATABASE|USE)\b/i', $st)) continue;
                $db->exec($st);
            }
            // Kunci layar per perangkat: dibuat langsung di sini agar tetap terpasang walau schema.sql lama.
            $db->exec('CREATE TABLE IF NOT EXISTS device_locks(id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, device_key CHAR(64) NOT NULL UNIQUE, pin_hash VARCHAR(255) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB');
            // PIN per akun di tiap perangkat (dibuat di sini juga agar tetap terpasang walau schema.sql lama)
            $db->exec('CREATE TABLE IF NOT EXISTS device_profiles(  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,  device_key CHAR(64) NOT NULL,  user_id INT UNSIGNED NOT NULL,  pin_hash VARCHAR(255) NOT NULL,  fails TINYINT UNSIGNED NOT NULL DEFAULT 0,  locked_until DATETIME NULL,  hidden TINYINT UNSIGNED NOT NULL DEFAULT 0,  last_used TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,  UNIQUE KEY dk_user(device_key,user_id),  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE ) ENGINE=InnoDB');
            $hasCol = fn(string $t, string $c) => (bool)$db->query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='$t' AND COLUMN_NAME='$c'")->fetchColumn();
            if (!$hasCol('device_profiles', 'hidden')) $db->exec('ALTER TABLE device_profiles ADD COLUMN hidden TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER locked_until'); // v21: profil disembunyikan dari layar PIN (akun tidak dihapus)
            // v23: PIN tablet milik AKUN (berlaku di semua perangkat), dengan penguncian bertingkat
            if (!$hasCol('users', 'pin_hash')) $db->exec('ALTER TABLE users ADD COLUMN pin_hash VARCHAR(255) NULL, ADD COLUMN pin_fails SMALLINT UNSIGNED NOT NULL DEFAULT 0, ADD COLUMN pin_locked_until DATETIME NULL');
            if (!$hasCol('users', 'avatar_ver')) $db->exec('ALTER TABLE users ADD COLUMN avatar_ver INT UNSIGNED NOT NULL DEFAULT 0');
            foreach (
                [
                    ['user_settings', 'clock_offset', 'ADD COLUMN clock_offset INT NULL'],
                    ['user_settings', 'cal_theme', "ADD COLUMN cal_theme VARCHAR(12) NOT NULL DEFAULT 'ocean'"],
                    ['games', 'owner_id', 'ADD COLUMN owner_id INT UNSIGNED NULL'],
                    ['games', 'kind', "ADD COLUMN kind ENUM('builtin','upload') NOT NULL DEFAULT 'builtin'"],
                    ['games', 'file_name', 'ADD COLUMN file_name CHAR(32) NULL'],
                    ['games', 'cover_name', 'ADD COLUMN cover_name VARCHAR(40) NULL'],
                    ['games', 'size_bytes', 'ADD COLUMN size_bytes INT UNSIGNED NOT NULL DEFAULT 0'],
                    ['games', 'created_at', 'ADD COLUMN created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP']
                ] as [$t, $c, $ddl]
            )
                if (!$hasCol($t, $c)) $db->exec("ALTER TABLE $t $ddl");
            if (!$hasCol('user_settings', 'dpi')) $db->exec('ALTER TABLE user_settings ADD COLUMN dpi SMALLINT UNSIGNED NOT NULL DEFAULT 320 AFTER icon_size');
            $db->exec("ALTER TABLE user_settings MODIFY wallpaper VARCHAR(20) NOT NULL DEFAULT 'dusk', MODIFY language VARCHAR(5) NOT NULL DEFAULT 'id'");
            $db->exec("ALTER TABLE user_files MODIFY category ENUM('file','photo','music','video') NOT NULL DEFAULT 'file'");
            // INFIRO CLOUD (v19-20): tabel baru dari database/019_infiro_cloud.sql, lalu kolom baru (aditif)
            foreach (preg_split('/;\s*\n/', (string)file_get_contents(__DIR__ . '/../../database/019_infiro_cloud.sql')) as $st2) {
                $st2 = trim(preg_replace('/^--.*$/m', '', $st2));
                if ($st2 !== '') $db->exec($st2);
            }
            foreach (
                [
                    ['games', 'app_type', "ADD COLUMN app_type ENUM('html','php') NOT NULL DEFAULT 'html'"],
                    ['games', 'version_code', 'ADD COLUMN version_code INT UNSIGNED NOT NULL DEFAULT 1'],
                    ['games', 'approval', "ADD COLUMN approval ENUM('approved','pending','rejected') NOT NULL DEFAULT 'approved'"],
                    ['games', 'app_dir', 'ADD COLUMN app_dir VARCHAR(40) NULL'],
                    ['user_game_installs', 'version_code', 'ADD COLUMN version_code INT UNSIGNED NOT NULL DEFAULT 1'],
                    ['app_databases', 'rt_ver', 'ADD COLUMN rt_ver TINYINT UNSIGNED NOT NULL DEFAULT 1']
                ] as [$t, $c, $ddl]
            )
                if (!$hasCol($t, $c)) $db->exec("ALTER TABLE $t $ddl");
            // v22: ulasan pengunjung & akun cepat tanpa password
            $db->exec('CREATE TABLE IF NOT EXISTS site_reviews(id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, name VARCHAR(50) NOT NULL, rating TINYINT UNSIGNED NOT NULL, comment VARCHAR(500) NOT NULL, ip_hash CHAR(64) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
            $db->exec('CREATE TABLE IF NOT EXISTS social_accounts(user_id INT UNSIGNED PRIMARY KEY, provider VARCHAR(10) NOT NULL, device_key CHAR(64) NOT NULL, has_password TINYINT UNSIGNED NOT NULL DEFAULT 0, FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB');
            self::seedDemo($db); // v24: akun dummy untuk penilaian selalu tersedia
            $db->exec('CREATE TABLE IF NOT EXISTS schema_meta(version INT NOT NULL)');
            $db->exec('DELETE FROM schema_meta');
            $db->exec('INSERT INTO schema_meta(version) VALUES (' . self::VERSION . ')');
        }
        $_SESSION['schema_v'] = self::VERSION;
    }
    /** Akun dummy user untuk penilaian, plus penguncian admin_demo lama. Hanya jalan saat versi skema naik. */
    private static function seedDemo(PDO $db): void
    {
        // admin_demo yang masih memakai password yang pernah dipublikasikan dikunci dengan password & PIN acak
        $q = $db->query("SELECT id, password_hash FROM users WHERE username='admin_demo'")->fetch(PDO::FETCH_ASSOC);
        if ($q && (password_verify('admin123', $q['password_hash']) || password_verify('Admin#Demo2026', $q['password_hash']))) {
            $db->prepare('UPDATE users SET password_hash=?, pin_hash=? WHERE id=?')->execute([password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT), password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT), $q['id']]);
        }
        $hash = password_hash('user1234', PASSWORD_DEFAULT);
        $pin = password_hash('1234', PASSWORD_DEFAULT);
        $id = (int)$db->query("SELECT id FROM users WHERE username='user_demo'")->fetchColumn();
        if ($id) {
            $db->prepare("UPDATE users SET password_hash=?, role='user', pin_hash=?, pin_fails=0, pin_locked_until=NULL WHERE id=?")->execute([$hash, $pin, $id]);
            return;
        }
        if ($db->query("SELECT 1 FROM users WHERE email='user@infiro.test'")->fetchColumn()) return; // email sudah dipakai akun lain
        $db->prepare("INSERT INTO users(username,email,password_hash,display_name,pin_hash) VALUES('user_demo','user@infiro.test',?,'User Demo',?)")->execute([$hash, $pin]);
        $db->prepare('INSERT INTO user_settings(user_id) VALUES(?)')->execute([(int)$db->lastInsertId()]);
    }
}
