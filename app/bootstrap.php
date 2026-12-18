<?php
declare(strict_types=1);
spl_autoload_register(function (string $c): void {
    $f = __DIR__ . '/' . strtolower(str_replace('\\', '/', substr($c, 4))) . '.php'; // semua nama folder/file huruf kecil (hosting Linux case-sensitive)
    if (str_starts_with($c, 'App\\') && is_file($f)) require $f;
});
ini_set('session.use_strict_mode', '1'); ini_set('session.use_only_cookies', '1'); ini_set('session.cookie_httponly', '1');
require_once __DIR__ . '/security.php';
sec_headers(false);
session_set_cookie_params(['httponly'=>true,'samesite'=>'Lax','secure'=>!empty($_SERVER['HTTPS'])]);
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
if (!isset($_SESSION['born'])) $_SESSION['born'] = time();
if (time() - (int)$_SESSION['born'] > 7 * 86400) { $_SESSION = []; session_regenerate_id(true); $_SESSION['born'] = time(); $_SESSION['csrf'] = bin2hex(random_bytes(16)); } // sesi maksimal 7 hari
