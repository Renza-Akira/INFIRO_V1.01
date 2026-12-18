<?php
require_once __DIR__ . '/app/security.php';
sec_headers(true);
$shot = fn($n, $a) => is_file(__DIR__ . "/assets/img/tutorial/$n.png") ? "<img loading=\"lazy\" src=\"assets/img/tutorial/$n.png\" alt=\"$a\">" : '';
$mascot = is_file(__DIR__ . '/assets/img/karakter-infiro.png');
$features = ['Virtual Tablet' => 'Tablet lengkap dengan layar kunci PIN, dock, dan pengaturan, langsung di browser.', 'Play Store' => 'Jelajahi katalog, pasang game, dan unggah karyamu (HTML atau PHP).', 'Game Center' => 'Pixel Quest, Space Defender, Dungeon Explorer, dan Puzzle Blocks.', 'Save Manager' => 'Kelola progres game yang mendukung penyimpanan.', 'Achievement Center' => 'Kumpulkan pencapaian dari permainanmu.', 'Leaderboard' => 'Bandingkan skormu dengan pemain lain.', 'Game Studio' => 'Catat proyek game, versi, dan perkembangan.', 'INFIRO Cloud' => 'Unggah aplikasi HTML dan PHP; PHP ditinjau admin.', 'Aplikasi bawaan' => 'Notes, Calendar, Camera, Gallery, File Manager, Music, Video, Settings.'];
$faq = ['Apa itu INFIRO?' => 'Tablet virtual berbasis web berisi aplikasi, game, dan alat developer.', 'Perlu di-install?' => 'Tidak. Cukup buka lewat browser.', 'Bagaimana cara login?' => 'Tekan Login, isi username atau email, password, dan PIN tablet (4-6 angka).', 'Bagaimana mengunggah game?' => 'Play Store, Unggah, pilih HTML atau PHP, isi data, lalu pilih file .html (HTML) atau ZIP (PHP).', 'Bisa unggah HTML?' => 'Bisa, berupa satu file .html.', 'Bisa unggah PHP?' => 'Bisa. index.php di tingkat teratas ZIP, lalu menunggu persetujuan admin.', 'Menyimpan progres?' => 'Game yang mendukung menyimpan lewat akunmu; kelola di Save Manager.', 'Bisa di Android?' => 'Bisa dibuka lewat browser Android.'];
$steps = [['Siapkan project', 'HTML: satu file .html. PHP + MySQL: project dengan index.php di tingkat teratas.', ''], ['Kemas ZIP (khusus PHP)', 'HTML tidak perlu di-ZIP. Untuk PHP, zip isi folder, bukan foldernya. database.sql boleh disertakan untuk tabel awal.', ''], ['Unggah', 'Buka tablet, Play Store, Unggah, pilih jenis HTML atau PHP + MySQL, isi informasi, lalu pilih file .html atau ZIP.', $shot('unggah', 'Form unggah di Play Store')], ['Tinjauan admin', 'Aplikasi PHP menunggu persetujuan. Hanya kode tepercaya yang boleh disetujui.', ''], ['Terbit', 'Setelah disetujui, aplikasi tersedia di katalog.', $shot('store', 'Play Store INFIRO')], ['Update', 'Play Store, pilih aplikasi, Update Aplikasi, unggah ZIP baru. Sertakan update.sql jika struktur database berubah. Database, uploads/, dan data/ dipertahankan.', '']];
$ic = fn($n) => "<img class=\"bi\" src=\"assets/img/icons/$n.svg\" alt=\"\" width=\"20\" height=\"20\">";
$v = fn($f) => $f . '?v=' . filemtime(__DIR__ . '/' . $f);
?>
<!doctype html>
<html lang="id">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>INFIRO Virtual Tablet</title>
    <link rel="icon" href="assets/img/logo-infiro.svg">
    <link rel="stylesheet" href="<?= $v('assets/css/landing.css') ?>">
</head>

<body>
    <nav><a class="logo" href="#home"><img src="assets/img/logo-infiro.svg" alt="">INFIRO</a><button id="burger" aria-label="Menu">☰</button>
        <div id="menu"><i id="ind"></i><?php foreach (['home' => 'Home', 'about' => 'About', 'tour' => 'Tampilan', 'features' => 'Features', 'games' => 'Games', 'dev' => 'Developer Center', 'tutorial' => 'Tutorial', 'faq' => 'FAQ'] as $i => $t) echo "<a href=\"#$i\">$t</a>"; ?><button data-auth="login">Login</button><button class="pri" data-enter>Open INFIRO</button></div>
    </nav>
    <header id="home">
        <div>
            <p class="tag">Lebih dari sekadar tablet virtual</p>
            <h1>Bukan sekadar tablet.<br>Ini adalah dunia digitalmu.</h1>
            <p>Kenalkan INFIRO, tablet virtual berbasis web yang menggabungkan hiburan, gaming, kreativitas, dan produktivitas dalam satu ekosistem.</p><button class="btn pri" data-enter>Jelajahi INFIRO</button> <button data-enter>Masuk ke tablet</button>
            <p class="plat">Buka lewat browser di: <b>Android</b> <b>Windows</b> <b>Laptop</b></p>
        </div>
        <div class="stage" id="char" tabindex="0" role="button" aria-label="Ajak bicara maskot"><?= $mascot ? '<img src="assets/img/karakter-infiro.png" alt="Maskot INFIRO">' : '<div class="device"><img src="assets/img/logo-infiro.svg" alt=""><b>INFIRO</b></div>' ?><div class="bubble"><img id="pose" src="assets/img/pose-0.jpg" alt="Pose maskot INFIRO">
                <p id="say" aria-live="polite"></p><button id="talk">Ceritakan padaku</button>
            </div>
        </div>
    </header>
    <section id="about">
        <h2>1. Apa itu INFIRO?</h2>
        <p class="lead"><b>Abstrak.</b> INFIRO adalah tablet virtual berbasis web yang menyatukan hiburan, kreativitas, dan produktivitas. Pengguna membukanya lewat browser tanpa pemasangan, sementara akun menyimpan data dan progresnya di server.</p>
        <div class="keys">
            <div class="card">
                <h3>Latar belakang</h3>
                <p>Aplikasi, game, dan karya sering tercecer di banyak tempat. INFIRO mengumpulkannya dalam satu layar yang terasa seperti tablet.</p>
            </div>
            <div class="card">
                <h3>Tujuan</h3>
                <p>Memberi ruang untuk bermain, mencatat, mengelola berkas, dan menerbitkan game buatan sendiri.</p>
            </div>
            <div class="card">
                <h3>Cara kerja</h3>
                <p>Antarmuka HTML, CSS, dan JavaScript berkomunikasi dengan API PHP. Data akun disimpan di MySQL.</p>
            </div>
            <div class="card">
                <h3>Keamanan</h3>
                <p>Password disimpan sebagai hash, tablet dikunci PIN, dan aplikasi PHP ditinjau admin sebelum terbit.</p>
            </div>
        </div>
    </section>
    <section id="tour">
        <h2>3. Tampilan dan fungsi tablet</h2>
        <p class="lead">Setiap gambar diambil dari aplikasi INFIRO yang dijalankan di server uji. Baca kartu untuk tahu gunanya dan cara memakainya.</p>
        <div class="tour"><?php
                            $T = [
                                'kunci' => ['Layar kunci', 'Gerbang tablet. Setiap pengguna punya kartu sendiri di perangkat ini.', 'Pilih kartumu, masukkan PIN 4-6 angka, tekan OK. Pengguna baru menekan kartu tambah.'],
                                'beranda' => ['Beranda', 'Pusat tablet: ikon aplikasi, jam, cuaca, level, dan pengaturan cepat.', 'Ketuk ikon untuk membuka aplikasi. Tombol di dock untuk kembali atau melihat aplikasi terbaru.'],
                                'store' => ['Play Store', 'Katalog game dan aplikasi, termasuk tempat mengunggah karyamu.', 'Cari, unduh, lalu mainkan. Pilih Unggah untuk mengirim file .html atau ZIP PHP.'],
                                'app-games' => ['Game Center', 'Pustaka game yang bisa dimainkan dari tablet.', 'Pilih game lalu tekan mainkan. Progres tersimpan pada game yang mendukung.'],
                                'app-saves' => ['Save Manager', 'Daftar simpanan progres permainanmu.', 'Periksa slot simpanan dan hapus yang tidak diperlukan.'],
                                'app-achv' => ['Achievement Center', 'Kumpulan pencapaian dari permainan.', 'Buka untuk melihat target yang sudah dan belum diraih.'],
                                'app-board' => ['Leaderboard', 'Peringkat skor antar pemain.', 'Bandingkan skormu lalu mainkan lagi untuk naik peringkat.'],
                                'app-studio' => ['Game Studio', 'Ruang mencatat proyek game dan versinya.', 'Buat proyek, tambahkan versi, lalu tulis catatan perubahan.'],
                                'app-notes' => ['Notes', 'Catatan pribadi di dalam tablet.', 'Buat catatan, isi, lalu simpan.'],
                                'app-calc' => ['Kalkulator', 'Hitungan cepat.', 'Tekan angka dan operator.'],
                                'app-calendar' => ['Kalender', 'Melihat tanggal dan agenda.', 'Buka lalu pilih tanggal.'],
                                'app-camera' => ['Kamera', 'Mengambil foto lewat kamera perangkat.', 'Izinkan akses kamera di browser.'],
                                'app-gallery' => ['Galeri', 'Tempat melihat gambar dan video milikmu.', 'Unggah atau pilih media untuk dibuka.'],
                                'app-files' => ['File Manager', 'Mengelola berkas akunmu.', 'Unggah, buka, atau hapus berkas.'],
                                'app-music' => ['Music', 'Pemutar lagu MP3, WAV, atau OGG.', 'Unggah lagu lalu tekan putar.'],
                                'app-video' => ['Video', 'Pemutar video MP4 (maksimal 35 MB).', 'Unggah video lalu ketuk untuk memutar.'],
                                'app-profile' => ['Profil', 'Identitas akunmu.', 'Ganti foto dan data akun.'],
                                'app-notif' => ['Notifikasi', 'Pemberitahuan akun dan sistem.', 'Buka untuk membaca pesan terbaru.'],
                                'app-settings' => ['Settings', 'Pengaturan tampilan dan akun.', 'Atur tema, wallpaper, bahasa, dan PIN.']
                            ];
                            $n = 0;
                            foreach ($T as $k => [$a, $b, $c]) if ($img = $shot($k, "Tampilan $a")) echo "<article class=\"card\"><figure>$img<figcaption>Gambar " . (++$n) . ". $a</figcaption></figure><h3>$a</h3><p>$b</p><div class=\"point\"><b>Cara pakai</b><br>$c</div></article>"; ?></div>
    </section>
    <section id="features">
        <h2>2. Fitur utama</h2>
        <div class="grid"><?php foreach ($features as $t => $d) echo "<details><summary>$t</summary><p>$d</p></details>"; ?></div>
    </section>
    <section id="games">
        <h2>Petualanganmu mulai di sini</h2>
        <div class="dash">
            <aside><b>INFIRO</b><a href="#features">Fitur</a><a href="#games">Game</a><a href="#dev">Developer</a><a href="#tutorial">Tutorial</a></aside>
            <div class="games"><?php foreach (['Pixel Quest' => 'Petualangan bergaya piksel.', 'Space Defender' => 'Pertahankan wilayah luar angkasa.', 'Dungeon Explorer' => 'Jelajahi lorong bawah tanah.', 'Puzzle Blocks' => 'Susun balok dan kejar skor.'] as $g => $d) {
                                    $s = strtolower(str_replace(' ', '-', $g));
                                    echo "<article>" . ($shot($s, $g) ?: "<div class=\"ph\">$g</div>") . "<h3>$g</h3><p>$d</p><button data-enter>Explore</button></article>";
                                } ?></div>
        </div>
    </section>
    <section id="dev">
        <h2>Buat game-mu sendiri. Tunjukkan kreativitasmu.</h2>
        <p class="lead">Kelola proyek di Game Studio, lalu kirim lewat INFIRO Cloud.</p>
        <ol class="flow">
            <li>Create</li>
            <li>Package</li>
            <li>Upload</li>
            <li>Review</li>
            <li>Publish</li>
        </ol>
    </section>
    <section id="tutorial">
        <h2>Cara mengunggah game sendiri</h2><?php foreach ($steps as $i => [$t, $d, $img]) echo "<details" . ($i ? '' : ' open') . "><summary>" . ($i + 1) . ". $t</summary><p>$d</p>$img</details>"; ?><h3>Contoh kode PHP agar terhubung</h3>
        <p>INFIRO menyediakan konstanta INFIRO_DB_HOST, PORT, NAME, USER, dan PASS. Pakai konstanta itu, jangan akun root. Taruh index.php dan database.sql (tabel awal) di tingkat teratas ZIP, unggah sebagai PHP + MySQL, lalu tunggu persetujuan admin.</p>
        <p><a class="btn pri" href="assets/contoh/contoh-php.zip" download>Unduh contoh ZIP</a></p><?php foreach (['index.php', 'database.sql'] as $c) echo "<details><summary>$c</summary><pre><code>" . htmlspecialchars(file_get_contents(__DIR__ . "/assets/contoh/$c")) . "</code></pre></details>"; ?>
    </section>
    <section id="faq">
        <h2>FAQ</h2><?php foreach ($faq as $q => $a) echo "<details><summary>$q</summary><p>$a</p></details>"; ?>
    </section>
    <section class="final"><img class="hero-end" loading="lazy" src="assets/img/karakter-infiro.png" alt="Maskot INFIRO memegang tablet">
        <h2>Your virtual world is waiting.</h2>
        <p>Semua petualangan digitalmu dimulai dari sini. Ingin mencoba INFIRO Virtual?</p><button class="pri big" data-enter>⚡ Ayo jalankan INFIRO</button>
        <p><button data-auth="login">Login INFIRO</button> <button data-auth="register">Register account</button></p>
    </section>
    <section id="ulasan">
        <h2>Komentar dan bintang</h2>
        <p id="avg" class="lead">Memuat ulasan…</p>
        <div class="rv">
            <form id="rf" class="card">
                <fieldset class="stars">
                    <legend>Beri bintang</legend><input type="radio" name="rating" id="s5" value="5"><label for="s5" title="5 bintang">★</label><input type="radio" name="rating" id="s4" value="4"><label for="s4" title="4 bintang">★</label><input type="radio" name="rating" id="s3" value="3"><label for="s3" title="3 bintang">★</label><input type="radio" name="rating" id="s2" value="2"><label for="s2" title="2 bintang">★</label><input type="radio" name="rating" id="s1" value="1"><label for="s1" title="1 bintang">★</label>
                </fieldset><input name="name" maxlength="50" placeholder="Nama kamu" required><textarea name="comment" maxlength="500" rows="4" placeholder="Tulis komentarmu" required></textarea><button class="pri">Kirim komentar</button>
                <p id="rmsg" role="status"></p>
            </form>
            <ul id="rl"></ul>
        </div>
    </section>
    <footer>
        <div class="kontak"><a href="mailto:rajendratjakrawangsagaming@gmail.com"><?= $ic('envelope') ?>rajendratjakrawangsagaming@gmail.com</a><a href="https://instagram.com/seni_buku_tuliss" target="_blank" rel="noopener"><?= $ic('instagram') ?>@seni_buku_tuliss</a><a href="https://wa.me/6281396320532" target="_blank" rel="noopener"><?= $ic('whatsapp') ?>081396320532</a></div>
        <p>© <?= date('Y') ?> Copyright by Infiro Virtual</p>
    </footer>
    <a id="wa" href="https://wa.me/6281396320532?text=Halo%20Infiro%2C%20saya%20ingin%20informasi%20lebih%20lanjut" target="_blank" rel="noopener" aria-label="Hubungi WhatsApp 081396320532"><?= $ic('whatsapp') ?><span>Info lebih lanjut</span></a>
    <dialog id="dlg" data-lenis-prevent aria-labelledby="dt"><button id="close" type="button" aria-label="Tutup">×</button>
        <div class="side"><img src="assets/img/pemandu/depan.png" alt="Maskot INFIRO"></div>
        <div class="main">
            <h3 id="dt"></h3>
            <div id="prof" hidden></div>
            <div id="authbox">
                <div class="seg"><button type="button" data-m="login">Login</button><button type="button" data-m="register">Register</button></div>
                <p class="note log">Belum punya akun? <button type="button" class="link" data-m="register">Register terlebih dahulu</button></p>
                <p class="note reg">Sudah punya akun? <button type="button" class="link" data-m="login">Login di sini</button></p>
                <form id="f" novalidate><input name="username" class="reg" placeholder="Username" autocomplete="username"><input name="email" class="reg" type="email" placeholder="Email" autocomplete="email"><input name="display_name" class="reg" placeholder="Nama tampilan" autocomplete="nickname"><input name="login" class="log" placeholder="Username atau email" autocomplete="username"><input name="password" type="password" placeholder="Password (min. 8)" autocomplete="current-password">
                    <div class="reg"><meter id="m" min="0" max="5" low="3" high="4" optimum="5" value="0"></meter><small id="mt">Kekuatan password</small></div><input name="password2" class="reg" type="password" placeholder="Ulangi password" autocomplete="new-password"><label><input type="checkbox" id="show"> Tampilkan password</label><label class="reg"><input type="checkbox" name="agree"> Saya menyetujui aturan penggunaan</label><button class="pri" id="go"></button>
                </form>
                <div class="alt log">
                    <p class="or">atau masuk dengan</p>
                    <div class="soc"><button type="button" data-p="google"><?= $ic('google') ?>Google</button><button type="button" data-p="facebook"><?= $ic('facebook') ?>Facebook</button><button type="button" data-p="microsoft"><?= $ic('microsoft') ?>Microsoft</button></div>
                    <div class="qk" hidden><input type="email" placeholder="Email kamu" aria-label="Email"><button type="button" class="pri">Lanjutkan tanpa password</button><small>Belum terhubung ke server penyedia, email tidak diverifikasi. Akun ini hanya bisa dibuka lagi dari perangkat ini.</small></div>
                </div>
            </div>
            <p id="err" role="alert"></p>
        </div>
    </dialog>
    <div id="cine" aria-hidden="true"><img class="zoom" src="assets/img/karakter-infiro.png" alt=""><img src="assets/img/logo-infiro.svg" alt=""><b>INFIRO</b></div>
    <script id="gtext" type="application/json">
        <?= str_replace('</', '<\\/', file_get_contents(__DIR__ . '/assets/audio/voice/pemandu/teks.json')) ?>
    </script>
    <script src="assets/js/vendor/lenis.min.js"></script>
    <script src="assets/js/vendor/motion.min.js"></script>
    <script src="<?= $v('assets/js/landing.js') ?>"></script>
    <script src="<?= $v('assets/js/guide.js') ?>"></script>
</body>

</html>