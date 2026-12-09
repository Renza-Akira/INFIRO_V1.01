<?php
declare(strict_types=1);
require __DIR__ . '/../inc/lib.php';

// Satu endpoint polling: heartbeat (otomatis di require_auth), tandai DELIVERED,
// kirim daftar percakapan, pesan baru, pembaruan status centang/hapus, dan indikator mengetik.
// Arsitektur ini bisa diganti WebSocket nanti tanpa mengubah format data di sisi klien.
$me = require_auth(true);
$in = input();
$pdo = db();

// Perangkat penerima sedang aktif -> semua pesan 'sent' untuk saya menjadi 'delivered'.
$pdo->prepare("UPDATE chatcuy_message_status SET status = 'delivered', delivered_at = NOW()
    WHERE account_id = ? AND status = 'sent'")->execute([$me]);

$out = ['ok' => true, 'now' => (int)$pdo->query('SELECT UNIX_TIMESTAMP()')->fetchColumn(),
        'conversations' => conversation_list($me)];

$cid = int_in($in, 'conversation_id');
if ($cid > 0) {
    $p = must_member($cid, $me);
    $after = int_in($in, 'after_id');
    $out['new_messages'] = load_messages($cid, $me, (int)$p['cleared_until_id'], 'AND m.id > :after', [':after' => $after], false, 100);

    $track = array_slice(array_values(array_filter(array_map('intval', is_array($in['track'] ?? null) ? $in['track'] : []))), 0, 100);
    $updates = [];
    if ($track) {
        $ph = implode(',', array_fill(0, count($track), '?'));
        $st = $pdo->prepare("SELECT m.id, m.sender_id, (m.deleted_for_all_at IS NOT NULL) AS deleted,
            (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id) AS st_total,
            (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id AND s.status IN ('delivered','read')) AS st_deliv,
            (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id AND s.status = 'read') AS st_read
            FROM chatcuy_messages m WHERE m.conversation_id = ? AND m.id IN ($ph)");
        $st->execute(array_merge([$cid], $track));
        foreach ($st->fetchAll() as $r) {
            $tot = (int)$r['st_total'];
            $status = null;
            if ((int)$r['sender_id'] === $me) {
                $status = ($tot > 0 && (int)$r['st_read'] >= $tot) ? 'read'
                        : (($tot > 0 && (int)$r['st_deliv'] >= $tot) ? 'delivered' : 'sent');
            }
            $updates[] = ['id' => (int)$r['id'], 'status' => $status, 'deleted' => (bool)$r['deleted']];
        }
    }
    $out['updates'] = $updates;

    $ty = $pdo->prepare('SELECT a.display_name FROM chatcuy_typing t JOIN chatcuy_accounts a ON a.id = t.account_id
        WHERE t.conversation_id = ? AND t.account_id <> ? AND t.last_typing_at > (NOW() - INTERVAL ' . (int)cfg('typing_window') . ' SECOND)');
    $ty->execute([$cid, $me]);
    $out['typing'] = $ty->fetchAll(PDO::FETCH_COLUMN);
}
json_out($out);
