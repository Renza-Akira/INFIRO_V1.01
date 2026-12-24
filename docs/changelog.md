# GameTab OS — Tahap 2 & 3 (bagian tablet)
## Pemasangan (XAMPP)
1. Salin folder `gametab-os` ke `htdocs`. Nyalakan Apache dan MySQL.
2. phpMyAdmin → tab Import → pilih `database/schema.sql`.
3. Cek `config/database.php` (default: user `root`, password kosong; ubah bila berbeda).
4. Buka http://localhost/gametab-os/ → Register → Login.
## Sudah berfungsi (belum diuji otomatis)
Register/Login/Logout (hash, session, CSRF, rate limit 5 gagal/15 menit, riwayat login), Settings tersimpan di DB, Notes (CRUD + cari + autosave), Calculator (tanpa eval), Notifications, Profile, Home/Back/Recent.
## Prototipe (belum dikerjakan)
Camera, Gallery, File Manager, Music, Calendar, Game Library, seluruh game, Save Manager, Achievement, Leaderboard, Game Studio.
## API (PATH_INFO)
`api/index.php/auth/register|login|logout|me`, `settings`, `notes[/id]`, `notifications[/id]`.
## Uji manual
Daftar 2 akun; catatan akun A tidak muncul di B; `curl -X PATCH .../api/index.php/notes/1` tanpa login → 401.
## Kunci layar (update)
Saat pertama dibuka (belum ada PIN) tablet meminta pembuatan PIN 4-6 angka (hash di tabel `device_settings`). Jika database lama sudah diimpor, impor `database/002_device.sql`.
Idle 25 dtk -> tablet terkunci & layar redup (sentuh untuk bangun, redup lagi setelah 15 dtk). 5 PIN salah -> tunggu 30 dtk (batas berbasis session; di server publik tambahkan batas per IP).
## Update: File Manager, Gallery, Camera
Impor `database/003_files.sql` jika DB lama sudah ada. File disimpan di `storage/uploads/<user_id>/` (nama acak, diakses hanya lewat `api/index.php/files/{id}`). Batas 5 MB/file, 50 MB/user. Kamera butuh `localhost` atau HTTPS.
Catatan: thumbnail Gallery memakai gambar asli (belum ada resize server).
## Update: Calendar & Music
Impor `database/004_events.sql` jika DB lama sudah ada. Waktu agenda disimpan UTC dan ditampilkan sesuai zona waktu browser. Pengingat: toast otomatis untuk agenda dalam 15 menit ke depan (cek tiap 60 detik). Music memutar file kategori `music` (upload via Music/File Manager); streaming mendukung HTTP Range agar bisa di-seek. Metadata lagu masih dari nama file (belum ada tabel `user_music`).
## Update: Game Library, Pixel Quest, Save Manager
Impor `database/005_games.sql` jika DB lama sudah ada (tabel `games`, `game_saves`, `game_statistics` + seed 4 game). Pixel Quest ada di `games/pixel-quest/` (halaman, CSS, JS terpisah; dimuat dalam iframe same-origin; `postMessage` divalidasi origin & source). Save divalidasi server (`PixelQuestValidator`) dan disimpan dalam transaksi bersama statistik. Menambah game baru: buat folder `games/<slug>/`, validator baru yang meng-implement `SaveValidatorInterface`, daftarkan di `api/index.php`.
## Update: Achievement Center & Leaderboard
Impor `database/006_achievements.sql` jika DB lama sudah ada. Pencapaian dievaluasi di server saat save (`SaveValidatorInterface::earned`), bersifat idempoten (UNIQUE), dan mengirim notifikasi. Leaderboard menyimpan skor terbaik per pemain per game (diperbarui dalam transaksi save), hanya menampilkan nama tampilan, skor, game, waktu; paginasi 10/halaman. Reset progres game tidak menghapus pencapaian/leaderboard. Status skor `plausible` = lolos pemeriksaan kewajaran, bukan bukti anti-cheat penuh.
## Update: Game Studio & Profil
Impor `database/007_studio.sql` jika DB lama sudah ada. Game Studio: CRUD proyek + versi (nomor versi unik per proyek) + catatan pengembangan, terisolasi per akun. Profil: ubah nama/email (unik), ubah password (verifikasi password lama, session diregenerasi), statistik pemakaian, 5 riwayat login terakhir. Belum ada: avatar, daftar sesi aktif, manajemen aset proyek.
## Update: Space Defender, ikon aplikasi, suara klik
Impor `database/008_space_defender.sql` jika DB lama sudah ada. Space Defender: `games/space-defender/`, validator `SpaceDefenderValidator` (kill/skor dicek kewajarannya), autosave tiap gelombang & saat game over (masuk leaderboard). Ikon aplikasi berupa SVG berwarna ala ponsel (kalender menampilkan tanggal hari ini). Suara klik dibuat dengan WebAudio (tanpa file audio), mengikuti pengaturan "Suara antarmuka" di Settings, juga di dalam game.
## Update: INFIRO
Impor `database/009_settings.sql` untuk DB lama (wallpaper 10 varian/Galeri + DPI). Layout baru meniru referensi (tablet diam, skala otomatis ke layar), kunci layar otomatis setelah 15 menit tanpa input (mouse/keyboard/sentuh, termasuk di dalam game), baterai virtual 100% tiap tablet dibuka, turun 1% / 15 menit, isi ulang lewat mini-game kabel (klik ikon baterai). Bahasa: menerjemahkan shell utama (sidebar/placeholder/notifikasi), belum seluruh aplikasi.
## Update: tablet mengikuti perangkat
Bingkai tablet kini memenuhi layar perangkat (tidak lagi ukuran tetap). Tata letak di dalam layar tablet bersifat cair dengan container query (panel kanan/sidebar menyesuaikan lebar layar tablet). Pengaturan DPI (160-640) hanya menskalakan isi layar tablet; resolusi logis ditampilkan di Settings.

## Update: tablet di tengah
Tablet kini berada di tengah layar dengan margin (bingkai terlihat), rasio 16:10 (portrait di layar tegak). CSS/JS memakai cache-busting `?v=` agar versi lama tidak tertahan di browser.
## Update: Video (MP4), 5 bahasa, instalasi skema otomatis
- Aplikasi **Video** (MP4, maks 35 MB; musik MP3 maks 20 MB; kuota 200 MB/akun). Video juga tampil di **Galeri**. Jika upload besar gagal, naikkan `upload_max_filesize` dan `post_max_size` di `php.ini` (XAMPP default 40M).
- Bahasa: Indonesia, English, العربية (RTL), 日本語, 中文. Terjemahan mencakup shell (sidebar, pencarian, Quick Settings, nama aplikasi, layar kunci); isi dalam aplikasi masih bahasa Indonesia.
- Skema database dibuat/diperbarui **otomatis** saat tablet dibuka (`App\Core\Installer`); database `gametab_os` juga dibuat otomatis bila belum ada. Impor SQL manual tidak lagi wajib (butuh MySQL menyala dan user dengan hak CREATE).

## Update: Dungeon Explorer & Puzzle Blocks
Kedua game aktif (`games/dungeon-explorer/`, `games/puzzle-blocks/`), save slot `main` ke MySQL dengan validator masing-masing, masuk Leaderboard & Achievement. Skema terpasang otomatis (Installer v11); `database/011_games_more.sql` hanya untuk impor manual.

## Catatan pengujian
Seluruh API diuji dengan PHP 8.3 + MariaDB 10.11 (pemasangan skema otomatis, register/login, upload MP3/MP4, streaming Range, save 4 game, achievement, leaderboard, settings, kalender, proyek, profil). Antarmuka (tampilan) belum diuji di browser. Pastikan ekstensi mbstring, fileinfo, pdo_mysql aktif (default di XAMPP).

Update: pengecekan upload MP3/MP4 kini juga memeriksa tanda tangan byte (ID3/frame MPEG, 'ftyp'), dan menyimpan MIME baku.
## Update: Play Store, mode Wi-Fi gaming, jam/cuaca/kalender live
- **Play Store** (app baru): semua game (bawaan + unggahan pengguna) harus **diunduh** dulu (animasi cincin + persen 0-100%, lalu Mainkan/Nanti) dan hanya bisa dibuka saat **Wi-Fi aktif**. Game HTML unggahan disajikan terisolasi (CSP + iframe sandbox). Panduan: `Panduan_Upload_Game_INFIRO.pdf`.
- **Wi-Fi** bisa dinyalakan/dimatikan (ikon top bar atau Quick Settings). Nyala = tampilan gaming neon, mati = tampilan polos; Play Store dan cuaca butuh Wi-Fi.
- **Jam**: otomatis ikut perangkat, atau diatur manual di Settings (offset disimpan di akun). **Kalender** mengikuti jam tablet secara live, ada tombol "Hari ini" dan 6 tema (Settings).
- **Cuaca**: data nyata dari Open-Meteo memakai lokasi browser (izin lokasi), bukan data demo.
- Pengisi daya: sumber listrik (kiri atas) dan gambar tablet (kanan bawah), selang acak, tombol "Acak ulang kabel".
- Skema otomatis v12 (`database/012_store_clock.sql` hanya untuk impor manual).
## Perbaikan: wallpaper foto & game HTML unggahan
- Wallpaper dari foto kini memakai URL absolut (sebelumnya tertulis relatif di variabel CSS sehingga gambar tidak ditemukan -> layar hitam).
- Game HTML unggahan: `localStorage` kini tersedia (disimpan di DB per akun + game, tabel `user_game_storage`), dialog alert/confirm/prompt dan form diizinkan, aktivitas input meneruskan ke pengatur kunci layar. Akses internet tetap diblokir.
## Update: kompatibilitas game buatan Claude
`window.storage` (get/set/delete/list, pribadi + shared; tabel `user_game_storage` dan `game_shared_storage`) tersedia di game unggahan, selain localStorage. Skrip/font boleh dari cdnjs, jsDelivr, Google Fonts. Batas file game 5 MB. Skema otomatis v14.
## Update: mode game layar penuh
Saat game dimainkan, jendela memenuhi layar tablet dengan bar navigasi (Recent, Home, Back) + tombol putar tablet (portrait/landscape) dan layar penuh browser. Kanvas game otomatis menyesuaikan ukuran layar tanpa scroll; tombol sentuh hanya tampil di perangkat sentuh, sedangkan laptop/PC memakai mouse dan keyboard.

## Update: kunci layar per perangkat (PIN tab sendiri) + Ganti password tab
- PIN kunci layar **tidak lagi satu untuk semua orang**. Tiap perangkat/browser punya PIN sendiri, diikat ke cookie acak `gt_dev` (httponly, SameSite=Lax); di DB hanya hash SHA-256 cookie + hash PIN yang disimpan (tabel `device_locks`, skema otomatis v15; `database/013_device_locks.sql` hanya untuk impor manual).
- Alur pengguna baru: buka tablet -> diminta **buat PIN baru** (4-6 angka + konfirmasi) -> otomatis diarahkan ke form **Register** -> Login.
- **Settings -> Kunci layar tablet -> Ganti password tab**: wajib PIN saat ini, PIN baru 4-6 angka, konfirmasi harus sama, PIN baru harus berbeda. Salah PIN lama dihitung ke batas percobaan (5 salah -> tunggu 30 dtk). Endpoint: `POST api/index.php/device/pin/change`.
- Catatan: PIN global lama (tabel `device_settings`) tidak dipakai lagi, jadi setiap perangkat membuat PIN baru satu kali. Jika cookie browser dihapus, perangkat dianggap baru. Akun yang sudah ada tetap bisa login.

## Intro sinematik INFIRO (VR boot)
- File: `assets/css/intro.css`, `assets/js/intro.js` (+ sedikit perubahan di `index.php`, `os.js`). Tanpa framework; efek suara disintesis Web Audio, jadi tidak butuh file audio.
- Tampil sekali per sesi browser dengan tombol **ENTER INFIRO** (browser butuh interaksi untuk audio). Skip: tombol SKIP atau Esc. Putar ulang / matikan: **Settings → Intro INFIRO**. Preferensi audio (volume, mute, AI voice, SFX) tersimpan di localStorage.
- Intro hanyalah overlay visual: PIN tablet, login/register, dan sesi PHP berjalan seperti biasa di bawahnya dan tidak bisa dilewati lewat intro. Dua status HUD terakhir hanya muncul setelah pengecekan perangkat ke server benar-benar sukses.
- Suara AI: pakai `assets/audio/voice/d1..d6.mp3` jika kamu menyediakannya (lihat README.txt di folder itu); jika tidak, fallback ke SpeechSynthesis bawaan browser (suara sistem, bukan suara premium).

## Update: PIN per akun + pilih pengguna + "Lupa PIN Anda?"
- Tiap akun yang pernah dipakai di sebuah tablet/browser punya **PIN sendiri** (tabel `device_profiles`, skema v17, maks. 8 akun per perangkat; hanya hash yang disimpan).
- Layar kunci: jika perangkat sudah punya akun -> tampil kartu username; klik username -> masukkan PIN miliknya -> langsung masuk ke tab user itu. Kartu **Pengguna baru** -> buat PIN baru -> daftar/login (PIN otomatis terikat ke akun yang login).
- **Lupa PIN Anda?**: wajib memasukkan password akun (dibatasi 5 salah/IP dan dicatat), baru boleh membuat PIN baru (berlaku 5 menit). PIN lama tidak bisa direset tanpa password akun.
- Salah PIN 5x -> kunci 30 detik (disimpan di DB per akun-perangkat). Logout otomatis mengunci tablet.
- Settings -> Ganti password tab mengganti PIN akun yang sedang masuk. `database/014_device_profiles.sql` hanya untuk impor manual (Installer membuat tabel otomatis).

## Update: mode perangkat, layar game penuh, Pustaka Game ikon, neumorphism
- **Settings -> Perangkat**: HP / Tablet / Laptop-PC (tersimpan di localStorage `gt_device`). Tablet & HP berbentuk bingkai; Laptop/PC memenuhi seluruh layar tanpa bingkai dan tanpa tombol rotasi.
- **Rotasi hanya saat main game** (tombol putar di navigasi game). Keluar dari game -> bentuk perangkat kembali semula (tablet = landscape); tidak lagi mengikuti orientasi layar browser.
- **Layar game penuh**: game dirender pada lebar logis perangkat (tablet 1280/800, HP 900/412) lalu diskalakan memenuhi area di atas navigasi, jadi tanpa scrollbar/terpotong. Navigasi: grup Recent/Home/Back di tengah, Putar & Layar penuh dipisah di kanan.
- **Pustaka Game**: grid ikon kotak + nama di bawah (gaya Play Store), latar terang; klik ikon -> lembar detail (Play / Continue / Reset).
- **Neumorphism** untuk Login/Register dan Profil (file `assets/css/device.css`).

## Update: mode HP realistis, Kamera lengkap, foto profil, neumorphism Play Store/Pustaka
- **Mode HP** (Settings -> Perangkat): punch-hole kamera, status bar ringkas (jam kiri, wifi+baterai kanan), beranda 4 kolom, dock 4 aplikasi + tombol navigasi (Recent/Home/Back), jendela aplikasi memenuhi layar dengan tombol tutup bulat.
- **Layar kunci**: daftar pengguna 1 baris yang bisa digeser, maksimal 6 profil per perangkat (yang paling lama tidak dipakai dilepas otomatis); keypad tidak lagi ikut tampil saat memilih pengguna (bug atribut `hidden`).
- **Kamera** (`assets/js/camera.js`): mode Malam/Foto/Potret, 10 template filter, HDR, flash (Mati/Auto/Nyala, torch bila didukung), ISO 100-3200, kecerahan -2..+2, rasio 1:1/4:3/16:9/Penuh, timer 3/5/7/10 dtk, garis bantu, cermin selfie, balik kamera, thumbnail ke Galeri. Pengaturan lanjutan ada di menu gear.
- **Foto profil**: Profil -> Ganti foto (dipotong persegi 320px, JPEG). Server hanya menerima JPEG valid (maks 300 KB), disimpan di `storage/avatars/` (diproteksi) dan ditampilkan di profil, status bar, dan kartu layar kunci. Skema v18 menambah kolom `users.avatar_ver`.
- **Play Store & Pustaka Game** memakai gaya neumorphism (`assets/css/device.css`).

## Perbaikan: tampilan Kamera
- Kamera sebelumnya tertimpa kelas lama `.cam` (titik kamera depan di bingkai tablet, `os.css`) dan ID `#cs`/`#cv` milik kamera lama. Kelas/ID kamera baru kini unik (`.gcam`, `#cshut`, `#cvid`), grup navigasi game memakai `.gnc` (bukan `.gc`).
- Layout kamera adaptif: portrait = kontrol di bawah; landscape/jendela lebar = mode & tombol rana pindah ke sisi kanan agar pratinjau tidak sempit.

## v21 — Layar PIN bersih, aplikasi layar penuh, neumorphism, musik latar
- Layar PIN: tombol **×** pada kartu akun menyembunyikannya dari perangkat ini (`device_profiles.hidden=1`). Akun & data TIDAK dihapus; login ulang dengan email/username + password memunculkannya lagi (`hidden=0`). Endpoint: `POST device/profile/hide`.
- Aplikasi dibuka layar penuh (`#ui.appfull`) dengan bilah navigasi bawah (Terbaru/Home/Kembali, rotasi, layar penuh browser).
- Neumorphism untuk isi semua aplikasi: `assets/css/neu-apps.css` (kamera & aplikasi iframe dikecualikan).
- Pemutar musik global + mini-player: musik tetap berbunyi saat Home/–/pindah aplikasi; berhenti hanya saat aplikasi Musik ditutup (×), ✕ mini-player, atau logout.
- Skema v21 (kolom `hidden`), dipasang otomatis oleh Installer.


## v22
- Hapus file/foto/video kini tetap berhasil walau file fisik hilang (sebelumnya "File tidak ditemukan"); daftar menandai file hilang.
- Kamera: jendela opaque di atas bilah status, default rasio Penuh.
- config/cloud.php: `admin_usernames` otomatis menjadikan akun admin (tombol Setujui/Tolak muncul).

## v34
- Pemandu "Temani aku": karakter cewek dari lembar karakter, satu bagian halaman = satu gambar (tidak ganti-ganti sudut), logo bulat dari wajah karakter, balon kata besar dengan sorotan kata yang sedang dibaca, bahasa gaul ("ini halaman Home ya, Teman-teman"). Responsif laptop, tablet, HP.
- Suara: otomatis memilih "Gadis (Natural)" bila ada (Microsoft Edge); opsional MP3 Gadis Neural lewat `tools/buat-suara-pemandu.py` agar sama di semua browser/perangkat. Kalimat ada di `assets/audio/voice/pemandu/teks.json`.
- Dialog Login/Register: karakter penuh di samping (tidak menutupi form); Google/Facebook/Microsoft hanya di Login dan di BAWAH form password; Register tanpa opsi tersebut. Ikon Google, Facebook, Microsoft, WhatsApp, Instagram, email berwarna (SVG inline) menggantikan ikon mask yang tidak tampil.
- Perbaikan login: `Open INFIRO`/`Buka tablet` tidak lagi menjawab "Login dulu" padahal sudah login (landing memakai `GET auth/status`, bukan `auth/me` yang butuh tablet terbuka). Akun yang baru login langsung diminta membuat/memasukkan PIN, tidak diminta login ulang di tablet.
- Batas percobaan login: dihitung sejak login berhasil terakhir dan pesan menyebut sisa menit.
- Perbaikan os.js: kode "akun cepat" yang berada di luar IIFE (menyebabkan ReferenceError `safe`) dipindah ke dalam; opsi Google/FB/Microsoft disembunyikan di tab Register tablet.

## v35
- PIN tidak diminta berulang: muat ulang/pindah tab/kembali dari aplikasi lain dalam 10 menit setelah aktif tidak mengunci lagi; layar kunci hanya meredup bila benar-benar diam 60 detik (sebelumnya meredup 15 dtk walau sedang mengetik PIN); ketukan OK berkali-kali tidak lagi mengembalikan ke "Buat PIN"; pesan kesalahan tampil jelas di layar kunci; konfirmasi PIN diberi label "Ulangi PIN yang sama untuk konfirmasi (2/2)".
- Tombol "Lewati dulu, buka tablet tanpa PIN" pada pembuatan PIN (endpoint `POST device/skip`).
- HP/tablet kecil tegak: bingkai tablet potret otomatis (lebar logis 820px), tombol PIN besar; mendatar kembali ke tampilan lama. Peringatan "Gunakan layar desktop" tidak muncul lagi saat tegak.

## v36
- PIN milik AKUN (kolom `users.pin_hash`, otomatis ditambahkan): dibuat sekali saat pertama kali; email/akun yang sudah punya PIN memakai PIN yang sama di perangkat mana pun (PIN lama per-perangkat otomatis dipindah). Setiap membuka tablet wajib PIN. Salah 5x terkunci 30 dtk, lalu bertahap sampai 30 menit.
- Alur: login/register di web -> Buka tablet -> (buat PIN pertama kali / masukkan PIN). Login/register bawaan tablet = cara ke-2 (register otomatis login). Tombol "Lewati PIN" dihapus.
- Keamanan: tablet hanya terbuka bila PIN akun yang SAMA dengan akun login (`unlocked_uid`), logout/login akun lain selalu mengunci ulang; CSP + nonce di index.php/tablet.php, X-Frame-Options, nosniff, Referrer/Permissions-Policy, HSTS (HTTPS); sesi strict + maksimal 7 hari; nama/komentar menolak `<`/`>`, karakter kontrol & pengecoh arah; panjang password dibatasi; username admin/system dicadangkan; waktu respons login disamakan; API `no-store`; folder tools/bin ditutup.
- Perbaikan: skrip viewport HP di tablet.php yang rusak (tag `<script>` ganda); pesan "Unexpected token '<'" (halaman keamanan hosting) ditangani + muat ulang otomatis sekali.

## Perbaikan: ganti password & akun dummy (skema v24)
- Ganti password selalu "Password saat ini salah": id input `pc` bentrok dengan elemen di `tablet.php`; diganti `pw0`.
- Akun dummy user dibuat/disetel ulang otomatis oleh Installer. Admin tidak dipublikasikan; `admin_demo` yang masih memakai password lama yang publik dikunci (skema v25).
