<?php
// File diagnosa sementara. Buka: http://localhost/gametab-os/check.php  -- HAPUS file ini setelah selesai.
header('Content-Type: text/plain; charset=utf-8');
error_reporting(E_ALL); ini_set('display_errors', '1');
$ok = fn($b) => $b ? 'OK   ' : 'GAGAL';
echo "== PHP ==\nVersi PHP      : " . PHP_VERSION . "  " . (version_compare(PHP_VERSION, '8.1.0', '>=') ? '(OK, minimal 8.1)' : '(GAGAL: proyek butuh PHP 8.1 atau lebih baru -> update XAMPP)') . "\n";
echo $ok(extension_loaded('pdo_mysql')) . " ekstensi pdo_mysql\n";
echo $ok(extension_loaded('mbstring')) . " ekstensi mbstring\n";
echo $ok(extension_loaded('fileinfo')) . " ekstensi fileinfo\n";
echo "\n== Config database ==\n";
$cfg = @include __DIR__ . '/config/database.php';
if (!is_array($cfg)) { echo "GAGAL config/database.php tidak terbaca\n"; exit; }
echo "host={$cfg['host']} port={$cfg['port']} db={$cfg['name']} user={$cfg['user']}\n";
echo "\n== Koneksi MySQL ==\n";
try {
    $p = new PDO("mysql:host={$cfg['host']};port={$cfg['port']};charset=utf8mb4", $cfg['user'], $cfg['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    echo "OK    terhubung ke server, versi " . $p->query('SELECT VERSION()')->fetchColumn() . "\n";
} catch (Throwable $e) { echo "GAGAL koneksi: " . $e->getMessage() . "\n  -> cek MySQL hidup di XAMPP Control Panel, port & password di config/database.php\n"; exit; }
echo "\n== Skema & API ==\n";
try {
    require __DIR__ . '/app/bootstrap.php';
    $db = App\Core\Database::pdo();
    echo "OK    database '{$cfg['name']}' & skema terpasang\n";
    foreach (['users', 'device_locks', 'schema_meta'] as $t) echo $ok((bool)$db->query("SHOW TABLES LIKE '$t'")->fetchColumn()) . " tabel $t\n";
    echo "Versi skema   : " . $db->query('SELECT version FROM schema_meta LIMIT 1')->fetchColumn() . " (harus 18)\n";
} catch (Throwable $e) { echo "GAGAL: " . get_class($e) . ": " . $e->getMessage() . "\n  di " . $e->getFile() . ':' . $e->getLine() . "\n"; }
echo "\nSelesai. Kirim seluruh teks ini jika masih ada yang GAGAL.\n";
