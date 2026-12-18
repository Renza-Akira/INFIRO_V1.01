<?php
// Backup berkala semua aplikasi PHP. Jalankan dari CLI: php bin/backup-all.php
// Windows (XAMPP): Task Scheduler -> C:\xampp\php\php.exe C:\xampp\htdocs\gametab-os\bin\backup-all.php (harian)
// Linux: crontab -e -> 0 2 * * * php /var/www/gametab-os/bin/backup-all.php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
chdir(dirname(__DIR__)); spl_autoload_register(function ($c) { $f = __DIR__ . '/../app/' . strtolower(str_replace('\\', '/', substr($c, 4))) . '.php'; if (str_starts_with($c, 'App\\') && is_file($f)) require $f; });
$db = App\Core\Database::pdo(); $cl = new App\Repositories\CloudRepository($db); $eng = new App\Services\AppEngineService($cl, new App\Repositories\NotificationRepository($db)); $n = 0;
foreach ($cl->all("SELECT * FROM games WHERE app_type='php' AND approval='approved'") as $g) { try { if (!$eng->verifyRuntime($g)) { echo $g['slug'] . " DIBEKUKAN (tamper)\n"; continue; } echo $g['slug'] . ' -> ' . $eng->backup((int)$g['id'], 'auto') . "\n"; $n++; } catch (Throwable $e) { echo $g['slug'] . ' GAGAL: ' . $e->getMessage() . "\n"; } }
echo "Selesai: $n backup\n";
