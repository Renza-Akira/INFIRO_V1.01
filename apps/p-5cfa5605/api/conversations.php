<?php
declare(strict_types=1);
require __DIR__ . '/../inc/lib.php';

$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
$me = require_auth($isPost);
$action = $_GET['action'] ?? 'list';

if (!$isPost) {
    if ($action === 'list') json_out(['ok' => true, 'conversations' => conversation_list($me)]);
    fail('Aksi tidak dikenal.', 404);
}
$in = input();

if ($action === 'open_direct') {
    $other = int_in($in, 'account_id');
    if ($other <= 0 || $other === $me) fail('Pengguna tidak valid.');
    $chk = db()->prepare('SELECT id FROM chatcuy_accounts WHERE id = ?');
    $chk->execute([$other]);
    if (!$chk->fetch()) fail('Pengguna tidak ditemukan.', 404);

    $key = min($me, $other) . '_' . max($me, $other);
    $pdo = db();
    $find = $pdo->prepare("SELECT id FROM chatcuy_conversations WHERE direct_key = ?");
    $find->execute([$key]);
    $cid = (int)$find->fetchColumn();
    if (!$cid) {
        $pdo->beginTransaction();
        try {
            $pdo->prepare("INSERT INTO chatcuy_conversations (type, direct_key, created_by) VALUES ('direct', ?, ?)")->execute([$key, $me]);
            $cid = (int)$pdo->lastInsertId();
            $ins = $pdo->prepare('INSERT INTO chatcuy_participants (conversation_id, account_id) VALUES (?, ?)');
            $ins->execute([$cid, $me]);
            $ins->execute([$cid, $other]);
            $pdo->commit();
        } catch (PDOException $e) {
            $pdo->rollBack();
            $find->execute([$key]); // balapan: percakapan sudah dibuat sisi lain
            $cid = (int)$find->fetchColumn();
            if (!$cid) throw $e;
        }
    }
    $o = $pdo->prepare('SELECT id, display_name, bio, phone FROM chatcuy_accounts WHERE id = ?');
    $o->execute([$other]);
    $u = $o->fetch();
    json_out(['ok' => true, 'conversation_id' => $cid,
        'user' => ['id' => (int)$u['id'], 'name' => $u['display_name'], 'bio' => $u['bio'], 'phone' => $u['phone']]]);
}

if ($action === 'delete_chat') {
    // Hapus percakapan dari daftar saya: riwayat sebelumnya disembunyikan untuk saya saja.
    $cid = int_in($in, 'conversation_id');
    must_member($cid, $me);
    $pdo = db();
    $pdo->beginTransaction();
    $pdo->prepare('UPDATE chatcuy_participants SET hidden = 1,
        cleared_until_id = COALESCE((SELECT MAX(id) FROM chatcuy_messages WHERE conversation_id = ?), 0)
        WHERE conversation_id = ? AND account_id = ?')->execute([$cid, $cid, $me]);
    $pdo->commit();
    json_out(['ok' => true]);
}

if ($action === 'mute') {
    $cid = int_in($in, 'conversation_id');
    must_member($cid, $me);
    db()->prepare('UPDATE chatcuy_participants SET is_muted = ? WHERE conversation_id = ? AND account_id = ?')
        ->execute([!empty($in['muted']) ? 1 : 0, $cid, $me]);
    json_out(['ok' => true]);
}

fail('Aksi tidak dikenal.', 404);
