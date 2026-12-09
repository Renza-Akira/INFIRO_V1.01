<?php
declare(strict_types=1);
require __DIR__ . '/../inc/bootstrap.php';

$action = $_GET['action'] ?? '';

if ($action === 'me') {
    $id = (int)($_SESSION['account_id'] ?? 0);
    $csrf = $_SESSION['csrf'];
    session_write_close();
    if ($id > 0) {
        $st = db()->prepare('SELECT * FROM chatcuy_accounts WHERE id = ?');
        $st->execute([$id]);
        if ($r = $st->fetch()) json_out(['ok' => true, 'auth' => true, 'me' => account_json($r), 'csrf' => $csrf]);
    }
    json_out(['ok' => true, 'auth' => false, 'csrf' => $csrf]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Metode tidak diizinkan.', 405);
check_csrf();
$in = input();

if ($action === 'register') {
    $email = strtolower(str_in($in, 'email', 190));
    $phone = normalize_phone(str_in($in, 'phone', 30));
    $pass  = is_string($in['password'] ?? null) ? $in['password'] : '';
    $name  = str_in($in, 'name', 40);
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) fail('Format email tidak valid.');
    if (!valid_phone($phone)) fail('Nomor HP harus 8-15 digit.');
    if (strlen($pass) < 8 || strlen($pass) > 200) fail('Password minimal 8 karakter.');
    if ($name === '') $name = ucfirst(explode('@', $email)[0]);

    $pdo = db();
    $chk = $pdo->prepare('SELECT email, phone FROM chatcuy_accounts WHERE email = ? OR phone = ?');
    $chk->execute([$email, $phone]);
    foreach ($chk->fetchAll() as $row) {
        if ($row['email'] === $email) fail('Email sudah terdaftar. Silakan login.', 409);
        fail('Nomor HP sudah terdaftar.', 409);
    }
    $pdo->prepare('INSERT INTO chatcuy_accounts (email, phone, password_hash, display_name, last_seen) VALUES (?,?,?,?,NOW())')
        ->execute([$email, $phone, password_hash($pass, PASSWORD_DEFAULT), $name]);
    $id = (int)$pdo->lastInsertId();
    session_regenerate_id(true);
    $_SESSION['account_id'] = $id;
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    $st = $pdo->prepare('SELECT * FROM chatcuy_accounts WHERE id = ?');
    $st->execute([$id]);
    json_out(['ok' => true, 'me' => account_json($st->fetch()), 'csrf' => $_SESSION['csrf']]);
}

if ($action === 'login') {
    // Pembatasan percobaan login (per session): 6 gagal -> tunggu 5 menit.
    $f = $_SESSION['login_fail'] ?? ['n' => 0, 't' => 0];
    if (time() - $f['t'] > 300) $f = ['n' => 0, 't' => time()];
    if ($f['n'] >= 6) fail('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 429);

    $email = strtolower(str_in($in, 'email', 190));
    $pass  = is_string($in['password'] ?? null) ? $in['password'] : '';
    $st = db()->prepare('SELECT * FROM chatcuy_accounts WHERE email = ?');
    $st->execute([$email]);
    $r = $st->fetch();
    // password_verify tetap dijalankan agar waktu respons seragam.
    $hash = $r['password_hash'] ?? '$2y$10$usesomesillystringforsaltuQ1pK4W3JrZ6Zc3u4V0x5kqS0Gm2e';
    if (!password_verify($pass, $hash) || !$r) {
        $f['n']++; $f['t'] = $f['t'] ?: time();
        $_SESSION['login_fail'] = $f;
        usleep(300000);
        fail('Email atau password salah.', 401);
    }
    unset($_SESSION['login_fail']);
    session_regenerate_id(true);
    $_SESSION['account_id'] = (int)$r['id'];
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    db()->prepare('UPDATE chatcuy_accounts SET last_seen = NOW() WHERE id = ?')->execute([$r['id']]);
    json_out(['ok' => true, 'me' => account_json($r), 'csrf' => $_SESSION['csrf']]);
}

if ($action === 'logout') {
    // Hanya menghapus session. Semua data chat tetap tersimpan di database.
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $p = session_get_cookie_params();
        setcookie(session_name(), '', time() - 3600, $p['path'], $p['domain'] ?? '', $p['secure'], $p['httponly']);
    }
    session_destroy();
    json_out(['ok' => true]);
}

if ($action === 'update_profile') {
    $id = require_auth(false); // CSRF sudah diperiksa di atas
    $name  = str_in($in, 'name', 40);
    $bio   = str_in($in, 'bio', 140);
    $phone = normalize_phone(str_in($in, 'phone', 30));
    if ($name === '') fail('Nama tidak boleh kosong.');
    if (!valid_phone($phone)) fail('Nomor HP harus 8-15 digit.');
    $dup = db()->prepare('SELECT id FROM chatcuy_accounts WHERE phone = ? AND id <> ?');
    $dup->execute([$phone, $id]);
    if ($dup->fetch()) fail('Nomor HP sudah dipakai akun lain.', 409);
    db()->prepare('UPDATE chatcuy_accounts SET display_name = ?, bio = ?, phone = ? WHERE id = ?')
        ->execute([$name, $bio, $phone, $id]);
    $st = db()->prepare('SELECT * FROM chatcuy_accounts WHERE id = ?');
    $st->execute([$id]);
    json_out(['ok' => true, 'me' => account_json($st->fetch())]);
}

if ($action === 'change_password') {
    $id = require_auth(false);
    $old = is_string($in['old'] ?? null) ? $in['old'] : '';
    $new = is_string($in['new'] ?? null) ? $in['new'] : '';
    if (strlen($new) < 8) fail('Password baru minimal 8 karakter.');
    $st = db()->prepare('SELECT password_hash FROM chatcuy_accounts WHERE id = ?');
    $st->execute([$id]);
    if (!password_verify($old, (string)$st->fetchColumn())) fail('Password lama salah.', 403);
    db()->prepare('UPDATE chatcuy_accounts SET password_hash = ? WHERE id = ?')
        ->execute([password_hash($new, PASSWORD_DEFAULT), $id]);
    json_out(['ok' => true]);
}

fail('Aksi tidak dikenal.', 404);
