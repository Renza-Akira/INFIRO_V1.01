# INFIRO – GameTab OS

Sistem operasi tablet/HP virtual berbasis web: login dengan PIN perangkat, aplikasi bawaan (Catatan, Kalender, Kamera, Galeri, File Manager, Musik, Video, Pengaturan), **Play Store** game, game bawaan (Pixel Quest, Space Defender, Dungeon Explorer, Puzzle Blocks), Save Manager, Achievement, Leaderboard, Game Studio, dan **INFIRO Cloud** (unggah aplikasi HTML/PHP dengan persetujuan admin).

**Website (live):** https://infiro-virtual.gamer.gd

## Teknologi
- **PHP 8.1+ murni dengan Pemrograman Berorientasi Objek** (tanpa framework): namespace `App\Core`, `App\Repositories`, `App\Services`, `App\Games`, autoload PSR-4 sederhana (`app/bootstrap.php`).
- MySQL / MariaDB (PDO, prepared statement), JavaScript vanilla, HTML/CSS.

## Struktur singkat
```
api/index.php        satu pintu REST API (router)
app/core/            Database, Installer (skema otomatis), ApiException
app/repositories/    akses data (User, Note, Game, File, Event, Cloud, ...)
app/services/        logika bisnis (Auth, FileService, StoreService, AppEngineService, ...)
app/games/           validator skor/save tiap game
assets/ games/       aset front-end dan game bawaan
config/              database.example.php (contoh), cloud.php (pengaturan)
database/            gametab_os.sql (database lengkap + data dummy)
```

## Instalasi
1. Buat database kosong (phpMyAdmin / panel hosting).
2. **Import** `database/gametab_os.sql` ke database tersebut (berisi struktur + data dummy).
3. Salin `config/database.example.php` menjadi `config/database.php`, isi host/nama DB/user/password.
4. Upload/jalankan proyek (XAMPP: `htdocs/`, hosting: `htdocs/`) lalu buka `index.php`.
   Skema juga dipasang/diperbarui otomatis oleh `App\Core\Installer` bila ada tabel yang kurang.

> `config/database.php` **tidak** ada di repository (berisi kredensial, di `.gitignore`).
> Mode debug nonaktif secara default (`config/cloud.php` → `'debug' => false`).

## Akun dummy (untuk penilaian)
| Role  | Username / Email | Password |
|-------|------------------|----------|
| Admin | `admin_demo` / `admin@infiro.test` | `Admin#Demo2026` |
| User  | `user_demo` / `user@infiro.test`   | `User#Demo2026`  |

Cara masuk: buka website → saat pertama kali di perangkat/browser baru, **buat PIN kunci layar sendiri** (4–6 angka, bebas, mis. `1234`) → pilih **Login** → isi username atau email dan password di atas.

Akun-akun ini hanya akun dummy aplikasi, bukan akses ke hosting/database.

## Hak akses per role
- **User**: seluruh aplikasi tablet (catatan, kalender, file, galeri, musik/video, kamera), Play Store, bermain game, save, achievement, leaderboard, Game Studio, mengunggah game/aplikasi untuk ditinjau.
- **Admin**: semua hak User + melihat katalog termasuk yang menunggu persetujuan, **menyetujui/menolak** aplikasi PHP yang diunggah pengguna (INFIRO Cloud), dan menerima notifikasi keamanan.

## Keamanan
Password di-hash (`password_hash`), CSRF token, rate limit login, prepared statement, validasi upload (tanda tangan byte, batas ukuran), folder `config/`, `app/`, `database/`, `storage/` diproteksi `.htaccess`. Aplikasi PHP unggahan dipindai dan wajib disetujui admin.

Riwayat pengembangan per tahap ada di `docs/changelog.md`.
