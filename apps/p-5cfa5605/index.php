<?php
$v = static fn(string $f): int => (int)@filemtime(__DIR__ . '/' . $f);
?><!doctype html>
<html lang="id" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#e4e8f0">
<title>ChatCuy</title>
<link rel="stylesheet" href="assets/css/chatcuy.css?v=<?= $v('assets/css/chatcuy.css') ?>">
</head>
<body>

<!-- LOGIN / DAFTAR -->
<main id="auth" class="auth" hidden>
  <section class="auth-card neu">
    <div class="brand"><span class="logo neu-in">💬</span><h1>ChatCuy</h1><p>Ngobrol santai, tetap terhubung.</p></div>
    <div class="seg neu-in" role="tablist">
      <button type="button" data-mode="login" class="on">Masuk</button>
      <button type="button" data-mode="register">Daftar</button>
    </div>
    <form id="authForm" autocomplete="on" novalidate>
      <label class="reg-only" hidden>Nama<input class="neu-in" id="fName" name="name" maxlength="40" placeholder="Nama tampilan" autocomplete="name"></label>
      <label>Email<input class="neu-in" id="fEmail" name="email" type="email" placeholder="nama@email.com" autocomplete="email" required></label>
      <label class="reg-only" hidden>No. HP<input class="neu-in" id="fPhone" name="phone" type="tel" placeholder="0812xxxxxxx" autocomplete="tel"></label>
      <label>Password<input class="neu-in" id="fPass" name="password" type="password" placeholder="Minimal 8 karakter" autocomplete="current-password" required></label>
      <p id="authErr" class="err" role="alert"></p>
      <button class="btn primary" id="authBtn" type="submit">Masuk</button>
    </form>
    <p class="hint">Email menjadi identitas akunmu. Pakai email yang sama di tablet mana pun untuk melihat obrolan yang sama.</p>
  </section>
</main>

<!-- APLIKASI -->
<div id="app" class="app" hidden>
  <aside class="side">
    <header class="side-head">
      <div id="meAv"></div>
      <div class="grow"><strong id="meName"></strong><small id="meBio"></small></div>
      <button class="icon neu" id="themeBtn" title="Ganti tema" aria-label="Ganti tema">🌓</button>
    </header>
    <div class="search neu-in"><span>🔍</span><input id="search" placeholder="Cari obrolan, nama, no HP, atau email" autocomplete="off"></div>
    <div id="list" class="list"></div>
    <nav class="nav">
      <button data-view="chats" class="on"><span>💬</span>Obrolan<b id="navBadge" hidden></b></button>
      <button data-view="starred"><span>⭐</span>Berbintang</button>
      <button data-view="profile"><span>👤</span>Profil</button>
    </nav>
  </aside>

  <section class="main" id="main">
    <div id="empty" class="empty">
      <div class="logo big neu-in">💬</div>
      <h2>Selamat datang di ChatCuy</h2>
      <p>Mulai percakapan dengan pengguna lain. Cari lewat nama, no HP, atau email di kolom pencarian.</p>
    </div>
    <div id="chat" class="chat" hidden>
      <header class="chat-head">
        <button class="icon neu back" id="backBtn" aria-label="Kembali">←</button>
        <div id="peerAv"></div>
        <div class="grow"><strong id="peerName"></strong><small id="peerStatus"></small></div>
        <button class="icon neu" id="chatMenuBtn" aria-label="Menu obrolan" title="Hapus obrolan">🗑️</button>
      </header>
      <div id="msgs" class="msgs"></div>
      <div id="replyBar" class="replybar neu-in" hidden></div>
      <div id="emoji" class="emoji neu" hidden></div>
      <footer class="composer">
        <button class="icon neu" id="emojiBtn" aria-label="Emoji">😊</button>
        <textarea id="input" class="neu-in" rows="1" maxlength="4000" placeholder="Tulis pesan"></textarea>
        <button class="icon send" id="sendBtn" aria-label="Kirim">➤</button>
      </footer>
    </div>
  </section>
</div>

<div id="menu" class="menu neu" hidden></div>
<div id="modal" class="modal" hidden></div>
<div id="toasts" class="toasts" aria-live="polite"></div>
<script src="assets/js/app.js?v=<?= $v('assets/js/app.js') ?>"></script>
</body>
</html>
