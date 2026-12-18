<?php
declare(strict_types=1);
require __DIR__ . '/../../app/bootstrap.php';
header('X-Frame-Options: SAMEORIGIN');
$ok = !empty($_SESSION['uid']) && !empty($_SESSION['unlocked']) && (int)($_SESSION['unlocked_uid'] ?? 0) === (int)$_SESSION['uid'];
if (!$ok) http_response_code(401);
?><!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf" content="<?= htmlspecialchars($_SESSION['csrf'], ENT_QUOTES) ?>"><title>Space Defender</title><link rel="stylesheet" href="game.css"></head><body>
<?php if (!$ok): ?><p class="bad">Sesi tidak valid atau tablet terkunci. Buka game dari GameTab OS.</p>
<?php else: ?>
<div class="bar"><button id="bk">← Library</button><span id="st">Memuat…</span><button id="sv">Simpan</button><button id="ps">Jeda</button><button id="rs">Main ulang</button></div>
<canvas id="cv" width="480" height="320"></canvas>
<div class="dp"><div><button data-k="ArrowLeft">◀</button><button data-k=" ">TEMBAK</button><button data-k="ArrowRight">▶</button></div></div>
<p id="msg">Panah/A-D bergerak, Spasi menembak, P jeda.</p><script src="game.js"></script>
<?php endif; ?></body></html>
