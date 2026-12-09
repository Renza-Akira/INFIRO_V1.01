<?php
declare(strict_types=1);

$CFG = require __DIR__ . '/config.php';
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

session_name('chatcuy_sid');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS'])]);
session_start();
if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));

function cfg(string $k) { global $CFG; return $CFG[$k]; }

function json_out(array $data, int $code = 200): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(string $msg, int $code = 400): never { json_out(['ok' => false, 'error' => $msg], $code); }

set_exception_handler(function (Throwable $e) {
    error_log('[ChatCuy] ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    fail('Terjadi kesalahan pada server.', 500);
});

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $d = cfg('db');
    $pdo = new PDO("mysql:host={$d['host']};port={$d['port']};dbname={$d['name']};charset=utf8mb4",
        $d['user'], $d['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => true,
        ]);
    return $pdo;
}

function input(): array {
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    $j = json_decode($raw, true);
    if (!is_array($j)) fail('JSON tidak valid.');
    return $j;
}

function check_csrf(): void {
    $t = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($t) || !hash_equals($_SESSION['csrf'], $t)) fail('Token keamanan tidak valid. Muat ulang halaman.', 403);
}

/** Wajib login. user_id hanya dari session server. Menutup session agar polling tidak saling memblokir. */
function require_auth(bool $post = false): int {
    $id = (int)($_SESSION['account_id'] ?? 0);
    if ($id <= 0) fail('Belum login.', 401);
    if ($post) check_csrf();
    session_write_close();
    // Heartbeat otomatis di setiap request terautentikasi.
    db()->prepare('UPDATE chatcuy_accounts SET last_seen = NOW() WHERE id = ?')->execute([$id]);
    return $id;
}

function normalize_phone(string $p): string {
    $d = preg_replace('/\D+/', '', $p) ?? '';
    if (str_starts_with($d, '0')) $d = '62' . substr($d, 1);
    return $d;
}
function valid_phone(string $d): bool { return (bool)preg_match('/^\d{8,15}$/', $d); }

function str_in(array $a, string $k, int $max): string {
    $v = $a[$k] ?? '';
    if (!is_string($v)) fail("Field $k tidak valid.");
    return mb_substr(trim($v), 0, $max);
}
function int_in(array $a, string $k): int { return (int)($a[$k] ?? 0); }

function account_json(array $r): array {
    return ['id' => (int)$r['id'], 'email' => $r['email'], 'phone' => $r['phone'],
            'name' => $r['display_name'], 'bio' => $r['bio']];
}
