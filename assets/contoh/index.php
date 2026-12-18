<?php
// Di INFIRO konstanta INFIRO_DB_* otomatis tersedia. Nilai cadangan untuk uji di XAMPP.
$db = new PDO(sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
    defined('INFIRO_DB_HOST') ? INFIRO_DB_HOST : '127.0.0.1',
    defined('INFIRO_DB_PORT') ? INFIRO_DB_PORT : 3306,
    defined('INFIRO_DB_NAME') ? INFIRO_DB_NAME : 'contoh_game'),
    defined('INFIRO_DB_USER') ? INFIRO_DB_USER : 'contoh_user',
    defined('INFIRO_DB_PASS') ? INFIRO_DB_PASS : 'contoh_pass',
    [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $nama = substr(trim($_POST['nama'] ?? ''), 0, 40);
    $skor = max(0, min(100000, (int)($_POST['skor'] ?? 0)));
    if ($nama !== '') $db->prepare('INSERT INTO skor (nama, nilai) VALUES (?, ?)')->execute([$nama, $skor]);
    header('Location: index.php'); exit;
}
?><!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<h1>Game Klik</h1>
<button onclick="s.value=+s.value+1">Klik +1</button>
<form method="post" action="index.php">
  <input name="nama" placeholder="Nama" maxlength="40" required>
  <input id="s" name="skor" value="0" readonly>
  <button>Simpan skor</button>
</form>
<ol><?php foreach ($db->query('SELECT nama, nilai FROM skor ORDER BY nilai DESC LIMIT 10') as $r)
    echo '<li>' . htmlspecialchars($r['nama']) . ': ' . (int)$r['nilai'] . '</li>'; ?></ol>
