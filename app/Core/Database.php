<?php
namespace App\Core;
use PDO;
final class Database {
    private static ?PDO $pdo = null;
    public static function pdo(): PDO {
        if (!self::$pdo) {
            $c = require __DIR__ . '/../../config/database.php';
            $o = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false, PDO::MYSQL_ATTR_FOUND_ROWS => true];
            $base = "mysql:host={$c['host']};port={$c['port']};charset=utf8mb4";
            try { self::$pdo = new PDO("$base;dbname={$c['name']}", $c['user'], $c['pass'], $o); }
            catch (\PDOException $e) {
                if (!str_contains($e->getMessage(), 'Unknown database')) throw $e;
                $p = new PDO($base, $c['user'], $c['pass'], $o); // database belum ada -> dibuat otomatis
                $p->exec('CREATE DATABASE IF NOT EXISTS `' . str_replace('`', '', $c['name']) . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
                self::$pdo = new PDO("$base;dbname={$c['name']}", $c['user'], $c['pass'], $o);
            }
            Installer::ensure(self::$pdo);
        }
        return self::$pdo;
    }
}
