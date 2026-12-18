<?php

namespace App\Core;

use PDO;

final class Database
{
    private static ?PDO $pdo = null;
    public static function pdo(): PDO
    {
        if (!self::$pdo) {
            $cf = __DIR__ . '/../../config/database.php';
            if (!is_file($cf)) throw new \RuntimeException('config/database.php belum ada. Salin config/database.example.php menjadi config/database.php lalu isi kredensial database.');
            $c = require $cf;
            $o = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false, PDO::MYSQL_ATTR_FOUND_ROWS => true];
            $base = "mysql:host={$c['host']};port={$c['port']};charset=utf8mb4";
            try {
                self::$pdo = new PDO("$base;dbname={$c['name']}", $c['user'], $c['pass'], $o);
            } catch (\PDOException $e) {
                if (!str_contains($e->getMessage(), 'Unknown database')) throw $e;
                // Di hosting gratis (InfinityFree) database dibuat lewat panel, bukan lewat kode -> beri pesan jelas
                try {
                    $p = new PDO($base, $c['user'], $c['pass'], $o);
                } catch (\PDOException $e2) {
                    throw $e;
                }
                $p->exec('CREATE DATABASE IF NOT EXISTS `' . str_replace('`', '', $c['name']) . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
                self::$pdo = new PDO("$base;dbname={$c['name']}", $c['user'], $c['pass'], $o);
            }
            Installer::ensure(self::$pdo);
        }
        return self::$pdo;
    }
}
