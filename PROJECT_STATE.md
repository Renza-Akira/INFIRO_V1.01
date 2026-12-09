# PROJECT_STATE — GameTab OS · INFIRO Cloud (Play Store)

## Status fase
| Fase | Status |
|---|---|
| 1 Audit | selesai |
| 2 Database (skema v19) | selesai, teruji (fresh + upgrade dari v18) |
| 3 Developer Center + Admin DB | selesai, teruji (API) · UI diuji jsdom saja |
| 4 Upload ZIP + validasi | selesai, teruji |
| 5 App Engine | **mode terbatas**, teruji di Apache+mod_php. Isolasi penuh BELUM (butuh VPS) |
| 6-7 Play Store + install/buka | selesai; ikon aplikasi PHP di launcher (diuji jsdom) |
| 8 Update/versi | selesai, teruji (HTML & PHP) |
| 9 Kolaborasi anggota kelompok | belum (1 akun pemilik per aplikasi) |
| 10 Analytics | dasar (live, install, sesi, rating) |
| Deteksi tamper | file pembatas diverifikasi saat launch/ping/cron; pelanggar dibekukan + audit, teruji |
| 11 Backup | selesai: manual + otomatis sebelum update/restore + `bin/backup-all.php`, teruji |
| 12 Produksi | belum |

## File baru
- `database/019_infiro_cloud.sql` · `config/cloud.php`
- `app/Repositories/CloudRepository.php`
- `app/Services/AppEngineService.php` (ZIP, scan, DB per app, runtime, update/promote, review, destroy)
- `app/Services/DevCenterService.php` (login Admin DB, overview, tabel, SQL)
- `bin/backup-all.php` · `INFIRO_PANDUAN.md`
- `assets/js/infiro-store.js` · `assets/css/infiro-store.css` (menimpa `APPS.store.run`; os.js TIDAK diubah)

## File lama yang disentuh (aditif)
- `app/Core/Installer.php`: VERSION 19, kolom baru + load 019 sql
- `api/index.php`: blok `store` diganti routes baru; halaman "versi usang" di `ugames/{slug}/play`; cover untuk app PHP
- `app/Repositories/GameRepository.php`: install mencatat versi; Library hanya game HTML
- `app/Services/AuthService.php`: `role` ikut dikirim ke UI
- `index.php`: 2 tag (css + js)

## DB (v19)
Kolom baru: `games.app_type/version_code/approval/app_dir`, `user_game_installs.version_code`.
Tabel baru: `game_reviews, app_versions, app_databases, app_sessions, app_audit_logs`.
Tiap app PHP: DB `if25c_app_NN` + user MySQL `ifa_NN` (hak hanya di DB itu).

## Keputusan teknis
- Admin DB = akun terpisah per aplikasi (dibuat saat upload) DAN harus pemilik aplikasi; non-pemilik mendapat 404.
- Aplikasi/update PHP butuh persetujuan admin (`UPDATE users SET role='admin' WHERE username='...'`). Atur di `config/cloud.php`.
- Persetujuan DITOLAK selama MySQL `root` tanpa password, KECUALI `config/cloud.php` `allow_open_root=true` (default untuk demo XAMPP; wajib false di produksi).
- App PHP jalan di iframe sandbox (tanpa allow-same-origin) di `apps/<slug>/`, sesi PHP & cookie terpisah.
- Update PHP: kode diganti, DB + folder `uploads/` `data/` dipertahankan; `update.sql` opsional.

## Catatan: os.js dibungkus IIFE; satu baris jembatan `window.GT` ditambahkan di akhir os.js agar infiro-store.js bisa memakai helper-nya.

- `app_compat` (config/cloud.php): iframe aplikasi memakai allow-same-origin (localStorage/cookie/fetch). Kompromi: JS aplikasi satu origin dengan GameTab; hanya untuk aplikasi yang sudah disetujui admin.
- Skema v20: `app_databases.rt_ver` (versi template runtime; naik = regenerasi otomatis, bukan tamper).

## Batas yang diketahui (jujur)
1. **Bypass terbukti**: kode PHP yang lolos pemindai dan menimpa `.htaccess` lewat string yang dirangkai (mis. `'.ht'.'access'`) dapat melepas `open_basedir`. File dibuat read-only sebagai lapis tambahan, tapi BUKAN isolasi. Mitigasi sekarang = tinjauan admin. Solusi sebenarnya: PHP-FPM pool per user Linux / Docker di VPS.
2. URL `apps/<slug>/` bisa dibuka langsung tanpa login GameTab (gating "versi usang" hanya lewat Play Store/launch).
3. Backtick & kode terobfuskasi tidak tertangkap pemindai.
4. Uji UI di browser sungguhan belum dilakukan.
5. Belum: light mode, anggota kelompok (1 pemilik/aplikasi), isolasi VPS, uji beban, uji di XAMPP Windows.
6. Deteksi tamper bersifat DETEKTIF: ada jeda antara serangan dan pemeriksaan berikutnya.
