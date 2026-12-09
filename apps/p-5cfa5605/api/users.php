<?php
declare(strict_types=1);
require __DIR__ . '/../inc/lib.php';

$me = require_auth(false);
$q = trim((string)($_GET['q'] ?? ''));
if (mb_strlen($q) < 2) json_out(['ok' => true, 'users' => []]);
$q = mb_substr($q, 0, 60);

// Pencarian: nama (sebagian), nomor HP (sebagian, min 4 digit), atau email (harus persis).
$like = '%' . addcslashes($q, '%_\\') . '%';
$digits = normalize_phone($q);
$params = [':me' => $me, ':name' => $like, ':email' => strtolower($q), ':win' => cfg('online_window')];
$phoneSql = '0';
if (strlen($digits) >= 4) { $phoneSql = 'a.phone LIKE :phone'; $params[':phone'] = '%' . $digits . '%'; }

$st = db()->prepare("SELECT a.id, a.display_name, a.bio, a.phone, UNIX_TIMESTAMP(a.last_seen) AS seen,
    (a.last_seen IS NOT NULL AND TIMESTAMPDIFF(SECOND, a.last_seen, NOW()) <= :win) AS online
  FROM chatcuy_accounts a
  WHERE a.id <> :me AND (a.display_name LIKE :name OR a.email = :email OR $phoneSql)
  ORDER BY a.display_name LIMIT 20");
$st->execute($params);
$users = array_map(fn($r) => [
    'id' => (int)$r['id'], 'name' => $r['display_name'], 'bio' => $r['bio'], 'phone' => $r['phone'],
    'online' => (bool)$r['online'], 'last_seen' => $r['seen'] ? (int)$r['seen'] : null,
], $st->fetchAll());
json_out(['ok' => true, 'users' => $users]);
