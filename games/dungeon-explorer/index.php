<?php
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
header('X-Frame-Options: SAMEORIGIN');
$ok = !empty($_SESSION['uid']) && !empty($_SESSION['unlocked']) && (int)($_SESSION['unlocked_uid'] ?? 0) === (int)$_SESSION['uid'];
if (!$ok) http_response_code(401);
?><!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf" content="<?= htmlspecialchars($_SESSION['csrf'], ENT_QUOTES) ?>"><title>Dungeon Explorer</title><link rel="stylesheet" href="game.css"></head><body>
<?php if (!$ok): ?><p class="bad">Sesi tidak valid atau tablet terkunci. Buka game dari GameTab OS.</p>
<?php else: ?>
<div class="bar"><button id="bk">← Library</button><span id="st">Memuat…</span><button id="sv">Simpan</button><button id="ps">Jeda</button><button id="rs">Main ulang</button></div>
<canvas id="cv" width="480" height="288"></canvas>
<div class="dp"><button data-d="0,-1">▲</button><div><button data-d="-1,0">◀</button><button data-d="1,0">▶</button></div><button data-d="0,1">▼</button></div>
<p id="msg">Panah/WASD bergerak. Ambil kunci untuk membuka pintu, tabrak monster untuk melawan.</p><script src="game.js"></script>
<?php endif; ?></body></html>
