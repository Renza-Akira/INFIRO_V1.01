<?php
declare(strict_types=1);
require __DIR__ . '/../inc/lib.php';

$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
$me = require_auth($isPost);
$action = $_GET['action'] ?? 'fetch';
$pdo = db();

/** Ambil pesan yang boleh diakses $me, atau 404. */
function accessible_message(int $mid, int $me): array {
    $st = db()->prepare('SELECT m.* FROM chatcuy_messages m
        JOIN chatcuy_participants p ON p.conversation_id = m.conversation_id AND p.account_id = ?
        WHERE m.id = ? AND m.id > p.cleared_until_id
        AND NOT EXISTS (SELECT 1 FROM chatcuy_message_deletions d WHERE d.message_id = m.id AND d.account_id = ?)');
    $st->execute([$me, $mid, $me]);
    $m = $st->fetch();
    if (!$m) fail('Pesan tidak ditemukan.', 404);
    return $m;
}

if (!$isPost) {
    if ($action === 'fetch') {
        $cid = (int)($_GET['conversation_id'] ?? 0);
        $p = must_member($cid, $me);
        $before = (int)($_GET['before_id'] ?? 0);
        $extra = $before > 0 ? 'AND m.id < :before' : '';
        $params = $before > 0 ? [':before' => $before] : [];
        $msgs = load_messages($cid, $me, (int)$p['cleared_until_id'], $extra, $params, true, 50);
        json_out(['ok' => true, 'messages' => $msgs, 'has_more' => count($msgs) === 50]);
    }
    if ($action === 'starred') {
        $st = $pdo->prepare(MSG_SELECT . " JOIN chatcuy_starred x ON x.message_id = m.id AND x.account_id = :me3
            JOIN chatcuy_participants p ON p.conversation_id = m.conversation_id AND p.account_id = :me4
            WHERE m.id > p.cleared_until_id
            AND NOT EXISTS (SELECT 1 FROM chatcuy_message_deletions d WHERE d.message_id = m.id AND d.account_id = :me5)
            ORDER BY x.starred_at DESC LIMIT 100");
        $st->execute([':me1' => $me, ':me3' => $me, ':me4' => $me, ':me5' => $me]);
        json_out(['ok' => true, 'messages' => array_map(fn($r) => fmt_msg($r, $me), $st->fetchAll())]);
    }
    fail('Aksi tidak dikenal.', 404);
}

$in = input();

if ($action === 'send') {
    $cid = int_in($in, 'conversation_id');
    must_member($cid, $me);
    $body = is_string($in['body'] ?? null) ? trim($in['body']) : '';
    if ($body === '') fail('Pesan kosong.');
    if (mb_strlen($body) > cfg('max_message_len')) fail('Pesan terlalu panjang.');
    if (!rate_limit_ok($me)) fail('Terlalu cepat mengirim pesan. Tunggu sebentar.', 429);
    $reply = int_in($in, 'reply_to_id') ?: null;
    if ($reply) {
        $rs = $pdo->prepare('SELECT 1 FROM chatcuy_messages WHERE id = ? AND conversation_id = ?');
        $rs->execute([$reply, $cid]);
        if (!$rs->fetch()) fail('Pesan yang dibalas tidak valid.');
    }
    $mid = insert_message($cid, $me, $body, $reply, false);
    $pdo->prepare('DELETE FROM chatcuy_typing WHERE conversation_id = ? AND account_id = ?')->execute([$cid, $me]);
    $msgs = load_messages($cid, $me, 0, 'AND m.id = :mid', [':mid' => $mid], false, 1);
    json_out(['ok' => true, 'message' => $msgs[0]]);
}

if ($action === 'read') {
    $cid = int_in($in, 'conversation_id');
    must_member($cid, $me);
    mark_read($cid, $me);
    json_out(['ok' => true]);
}

if ($action === 'typing') {
    $cid = int_in($in, 'conversation_id');
    must_member($cid, $me);
    $pdo->prepare('INSERT INTO chatcuy_typing (conversation_id, account_id, last_typing_at) VALUES (?,?,NOW())
        ON DUPLICATE KEY UPDATE last_typing_at = NOW()')->execute([$cid, $me]);
    json_out(['ok' => true]);
}

if ($action === 'delete') {
    $mid = int_in($in, 'message_id');
    $mode = $in['mode'] ?? '';
    $m = accessible_message($mid, $me);
    if ($mode === 'me') {
        $pdo->prepare('INSERT IGNORE INTO chatcuy_message_deletions (message_id, account_id) VALUES (?,?)')->execute([$mid, $me]);
        json_out(['ok' => true]);
    }
    if ($mode === 'all') {
        if ((int)$m['sender_id'] !== $me) fail('Hanya pengirim yang bisa menghapus untuk semua orang.', 403);
        if (time() - strtotime((string)$m['created_at']) > cfg('delete_all_window')) fail('Batas waktu hapus untuk semua orang sudah lewat.', 403);
        $pdo->beginTransaction();
        $pdo->prepare("UPDATE chatcuy_messages SET deleted_for_all_at = NOW(), body = '' WHERE id = ?")->execute([$mid]);
        $pdo->prepare('DELETE FROM chatcuy_starred WHERE message_id = ?')->execute([$mid]);
        $pdo->commit();
        json_out(['ok' => true]);
    }
    fail('Mode hapus tidak valid.');
}

if ($action === 'star') {
    $mid = int_in($in, 'message_id');
    $m = accessible_message($mid, $me);
    if ($m['deleted_for_all_at'] !== null) fail('Pesan sudah dihapus.');
    if (!empty($in['on'])) {
        $pdo->prepare('INSERT IGNORE INTO chatcuy_starred (account_id, message_id) VALUES (?,?)')->execute([$me, $mid]);
    } else {
        $pdo->prepare('DELETE FROM chatcuy_starred WHERE account_id = ? AND message_id = ?')->execute([$me, $mid]);
    }
    json_out(['ok' => true]);
}

if ($action === 'forward') {
    $mid = int_in($in, 'message_id');
    $m = accessible_message($mid, $me);
    if ($m['deleted_for_all_at'] !== null) fail('Pesan sudah dihapus.');
    $targets = array_slice(array_unique(array_map('intval', is_array($in['conversation_ids'] ?? null) ? $in['conversation_ids'] : [])), 0, 5);
    if (!$targets) fail('Pilih percakapan tujuan.');
    foreach ($targets as $cid) must_member($cid, $me);
    if (!rate_limit_ok($me)) fail('Terlalu cepat mengirim pesan.', 429);
    foreach ($targets as $cid) insert_message($cid, $me, (string)$m['body'], null, true, (string)$m['type']);
    json_out(['ok' => true, 'count' => count($targets)]);
}

fail('Aksi tidak dikenal.', 404);
