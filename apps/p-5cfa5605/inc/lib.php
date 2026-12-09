<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

/** Kembalikan baris participants jika $me anggota percakapan, selain itu 403. */
function must_member(int $cid, int $me): array {
    $st = db()->prepare('SELECT * FROM chatcuy_participants WHERE conversation_id = ? AND account_id = ?');
    $st->execute([$cid, $me]);
    $p = $st->fetch();
    if (!$p) fail('Percakapan tidak ditemukan.', 403);
    return $p;
}

function fmt_msg(array $r, int $me): array {
    $mine = (int)$r['sender_id'] === $me;
    $status = null;
    if ($mine) {
        $tot = (int)$r['st_total'];
        $status = ($tot > 0 && (int)$r['st_read'] >= $tot) ? 'read'
                : (($tot > 0 && (int)$r['st_deliv'] >= $tot) ? 'delivered' : 'sent');
    }
    $del = (bool)$r['deleted'];
    $reply = null;
    if ($r['r_id'] !== null) {
        $reply = ['id' => (int)$r['r_id'], 'name' => $r['r_name'],
                  'body' => $r['r_deleted'] ? 'Pesan ini telah dihapus' : mb_substr((string)$r['r_body'], 0, 120)];
    }
    return [
        'id' => (int)$r['id'], 'conversation_id' => (int)$r['conversation_id'],
        'sender_id' => (int)$r['sender_id'], 'sender_name' => $r['sender_name'],
        'mine' => $mine, 'body' => $del ? '' : (string)$r['body'], 'type' => $r['type'],
        'deleted' => $del, 'forwarded' => (bool)$r['forwarded'], 'reply' => $reply,
        'time' => (int)$r['t'], 'status' => $status, 'starred' => (bool)$r['starred'],
    ];
}

const MSG_SELECT = "SELECT m.id, m.conversation_id, m.sender_id, a.display_name AS sender_name, m.body, m.type,
    m.reply_to_id, m.forwarded, UNIX_TIMESTAMP(m.created_at) AS t, (m.deleted_for_all_at IS NOT NULL) AS deleted,
    r.id AS r_id, r.body AS r_body, ra.display_name AS r_name, (r.deleted_for_all_at IS NOT NULL) AS r_deleted,
    (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id) AS st_total,
    (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id AND s.status IN ('delivered','read')) AS st_deliv,
    (SELECT COUNT(*) FROM chatcuy_message_status s WHERE s.message_id = m.id AND s.status = 'read') AS st_read,
    EXISTS(SELECT 1 FROM chatcuy_starred sr WHERE sr.message_id = m.id AND sr.account_id = :me1) AS starred
  FROM chatcuy_messages m
  JOIN chatcuy_accounts a ON a.id = m.sender_id
  LEFT JOIN chatcuy_messages r ON r.id = m.reply_to_id
  LEFT JOIN chatcuy_accounts ra ON ra.id = r.sender_id";

/** Pesan yang boleh dilihat $me (menghormati "hapus chat" dan "hapus untuk saya"). */
function load_messages(int $cid, int $me, int $cleared, string $extra, array $params, bool $desc, int $limit): array {
    $sql = MSG_SELECT . " WHERE m.conversation_id = :cid AND m.id > :cl
        AND NOT EXISTS (SELECT 1 FROM chatcuy_message_deletions d WHERE d.message_id = m.id AND d.account_id = :me2)
        $extra ORDER BY m.id " . ($desc ? 'DESC' : 'ASC') . ' LIMIT ' . (int)$limit;
    $st = db()->prepare($sql);
    $st->execute($params + [':me1' => $me, ':me2' => $me, ':cid' => $cid, ':cl' => $cleared]);
    $rows = array_map(fn($r) => fmt_msg($r, $me), $st->fetchAll());
    return $desc ? array_reverse($rows) : $rows;
}

function conversation_list(int $me): array {
    $sql = "SELECT c.id, c.type, c.title, p.is_muted,
        o.id AS other_id, o.display_name AS other_name, o.bio AS other_bio, o.phone AS other_phone,
        UNIX_TIMESTAMP(o.last_seen) AS other_seen,
        (o.last_seen IS NOT NULL AND TIMESTAMPDIFF(SECOND, o.last_seen, NOW()) <= :win) AS other_online,
        lm.id AS lm_id, lm.body AS lm_body, lm.type AS lm_type, lm.sender_id AS lm_sender,
        UNIX_TIMESTAMP(lm.created_at) AS lm_time, (lm.deleted_for_all_at IS NOT NULL) AS lm_deleted,
        (SELECT COUNT(*) FROM chatcuy_messages m WHERE m.conversation_id = c.id AND m.sender_id <> :me1
            AND m.id > p.last_read_message_id AND m.id > p.cleared_until_id AND m.deleted_for_all_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM chatcuy_message_deletions d WHERE d.message_id = m.id AND d.account_id = :me2)) AS unread,
        (SELECT st.status FROM chatcuy_message_status st WHERE st.message_id = lm.id
            ORDER BY (st.status='sent') DESC, (st.status='delivered') DESC LIMIT 1) AS lm_status
      FROM chatcuy_participants p
      JOIN chatcuy_conversations c ON c.id = p.conversation_id
      LEFT JOIN chatcuy_participants op ON op.conversation_id = c.id AND op.account_id <> :me3 AND c.type = 'direct'
      LEFT JOIN chatcuy_accounts o ON o.id = op.account_id
      LEFT JOIN chatcuy_messages lm ON lm.id = (SELECT MAX(m2.id) FROM chatcuy_messages m2
            WHERE m2.conversation_id = c.id AND m2.id > p.cleared_until_id
            AND NOT EXISTS (SELECT 1 FROM chatcuy_message_deletions d2 WHERE d2.message_id = m2.id AND d2.account_id = :me4))
      WHERE p.account_id = :me5 AND p.hidden = 0
      ORDER BY COALESCE(lm.id, 0) DESC, c.id DESC";
    $st = db()->prepare($sql);
    $st->execute([':win' => cfg('online_window'), ':me1' => $me, ':me2' => $me, ':me3' => $me, ':me4' => $me, ':me5' => $me]);
    $out = [];
    foreach ($st->fetchAll() as $r) {
        $direct = $r['type'] === 'direct';
        $preview = '';
        if ($r['lm_id'] !== null) {
            $preview = $r['lm_deleted'] ? 'Pesan ini telah dihapus' : mb_substr((string)$r['lm_body'], 0, 80);
        }
        $out[] = [
            'id' => (int)$r['id'], 'type' => $r['type'],
            'name' => $direct ? $r['other_name'] : $r['title'],
            'other_id' => $direct ? (int)$r['other_id'] : null,
            'bio' => $direct ? $r['other_bio'] : null,
            'phone' => $direct ? $r['other_phone'] : null,
            'online' => $direct ? (bool)$r['other_online'] : false,
            'last_seen' => $direct && $r['other_seen'] ? (int)$r['other_seen'] : null,
            'unread' => (int)$r['unread'], 'muted' => (bool)$r['is_muted'],
            'last' => $r['lm_id'] === null ? null : [
                'id' => (int)$r['lm_id'], 'preview' => $preview, 'time' => (int)$r['lm_time'],
                'mine' => (int)$r['lm_sender'] === $me, 'deleted' => (bool)$r['lm_deleted'],
                'status' => (int)$r['lm_sender'] === $me ? ($r['lm_status'] ?? 'sent') : null,
            ],
        ];
    }
    return $out;
}

/** Simpan satu pesan + baris status penerima dalam satu transaksi. Mengembalikan id pesan. */
function insert_message(int $cid, int $me, string $body, ?int $replyTo, bool $forwarded, string $type = 'text'): int {
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO chatcuy_messages (conversation_id, sender_id, body, type, reply_to_id, forwarded) VALUES (?,?,?,?,?,?)')
            ->execute([$cid, $me, $body, $type, $replyTo, $forwarded ? 1 : 0]);
        $mid = (int)$pdo->lastInsertId();
        $pdo->prepare("INSERT INTO chatcuy_message_status (message_id, account_id, status)
            SELECT ?, account_id, 'sent' FROM chatcuy_participants WHERE conversation_id = ? AND account_id <> ?")
            ->execute([$mid, $cid, $me]);
        $pdo->prepare('UPDATE chatcuy_participants SET hidden = 0 WHERE conversation_id = ?')->execute([$cid]);
        $pdo->prepare('UPDATE chatcuy_participants SET last_read_message_id = ? WHERE conversation_id = ? AND account_id = ?')
            ->execute([$mid, $cid, $me]);
        $pdo->prepare('UPDATE chatcuy_conversations SET updated_at = NOW() WHERE id = ?')->execute([$cid]);
        $pdo->commit();
        return $mid;
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }
}

function rate_limit_ok(int $me): bool {
    $st = db()->prepare('SELECT COUNT(*) FROM chatcuy_messages WHERE sender_id = ? AND created_at > (NOW() - INTERVAL 10 SECOND)');
    $st->execute([$me]);
    return (int)$st->fetchColumn() < cfg('rate_limit');
}

function mark_read(int $cid, int $me): void {
    $pdo = db();
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE chatcuy_message_status s JOIN chatcuy_messages m ON m.id = s.message_id
        SET s.status = 'read', s.read_at = NOW(), s.delivered_at = COALESCE(s.delivered_at, NOW())
        WHERE s.account_id = ? AND m.conversation_id = ? AND s.status <> 'read'")->execute([$me, $cid]);
    $pdo->prepare('UPDATE chatcuy_participants SET last_read_message_id = GREATEST(last_read_message_id,
        COALESCE((SELECT MAX(id) FROM chatcuy_messages WHERE conversation_id = ?), 0))
        WHERE conversation_id = ? AND account_id = ?')->execute([$cid, $cid, $me]);
    $pdo->commit();
}
