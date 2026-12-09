# INFIRO Play Store — Panduan Pasang & Operasi

## A. XAMPP (demo kelas)
1. Salin folder ke `C:\xampp\htdocs\gametab-os\`, nyalakan Apache + MySQL.
2. **Password root MySQL**: untuk DEMO LOKAL boleh dibiarkan kosong (bawaan XAMPP) karena `config/cloud.php` memakai `'allow_open_root' => true`. Risikonya: aplikasi PHP yang sengaja jahat bisa masuk MySQL sebagai root; kode yang menulis `'root'` di koneksi database otomatis ditolak sebagai lapis tambahan. **Jika dipakai online/VPS atau oleh orang yang tidak dikenal: ubah ke `false` dan beri password root:**
   `C:\xampp\mysql\bin\mysqladmin -u root password PASSWORDANDA`, lalu samakan di `C:\xampp\phpMyAdmin\config.inc.php` dan `config/database.php` (`'pass' => 'PASSWORDANDA'`).
3. Pastikan ekstensi `zip`, `fileinfo`, `pdo_mysql`, `mysqli` aktif di `php.ini` (restart Apache bila diubah).
4. Buka `http://localhost/gametab-os/` — skema v19 terpasang otomatis.
5. Jadikan dosen/Anda admin (phpMyAdmin): `UPDATE users SET role='admin' WHERE username='namaanda';`
6. **Uji isolasi**: unggah ZIP kecil berisi `index.php` yang menampilkan `ini_get('open_basedir')` dan `INFIRO_DB_NAME`. Setujui sebagai admin, buka. Jika `open_basedir` kosong, Apache XAMPP tidak membaca `.htaccess` (cek `AllowOverride All` pada `httpd.conf` untuk htdocs).
7. Hapus `check.php`.
8. Backup berkala (Task Scheduler harian): `C:\xampp\php\php.exe C:\xampp\htdocs\gametab-os\bin\backup-all.php`

## B. Alur untuk mahasiswa
- **Unggah**: Play Store → Unggah → pilih HTML atau PHP. PHP: ZIP dengan `index.php` (+ `database.sql`), buat akun Admin DB.
- **Koneksi DB di kode**: konstanta `INFIRO_DB_HOST`, `INFIRO_DB_NAME`, `INFIRO_DB_USER`, `INFIRO_DB_PASS`, atau `mysqli_connect()` tanpa argumen. PDO: `new PDO('mysql:host='.INFIRO_DB_HOST.';dbname='.INFIRO_DB_NAME, INFIRO_DB_USER, INFIRO_DB_PASS)`.
- **Dilarang** (kode ditolak): `exec/system/shell_exec/eval/mail/chmod/...`, mengubah `open_basedir`, menyebut `.htaccess`.
- **Update**: buka aplikasi di Play Store → Update Aplikasi → unggah versi baru. Database, `uploads/`, `data/` aman. Ada `update.sql` di ZIP bila tabel berubah.
- **Admin DB**: tombol DB di halaman aplikasi (hanya pemilik) → login akun Admin DB → Ringkasan live, Database, Ulasan, Versi, Backup.

## C. Untuk dosen/admin
- Aplikasi & update PHP muncul bertanda "Menunggu admin": buka detailnya → **Setujui / Tolak**. Tinjau kode (folder `apps/_stage/<slug>` sebelum disetujui).
- Aplikasi yang mengubah file pembatas otomatis **dibekukan** + notifikasi + `app_audit_logs` (`action='app.tamper'`). Bila terjadi, ganti password MySQL root.
- Pengaturan: `config/cloud.php`.

## D. Deploy ke VPS (BELUM DIUJI — rencana)
Kode tidak perlu diubah; yang berubah konfigurasi: HTTPS, user MySQL khusus (bukan root; butuh `CREATE USER` + `GRANT OPTION` pada `gametab_os` dan `if25c_app_%`), `apps/` & `storage/` writable oleh user web.
Isolasi penuh (menutup celah bypass `.htaccess`): jalankan tiap aplikasi di PHP-FPM pool sendiri (`user`/`group` Linux berbeda, `open_basedir`, `disable_functions` di level pool — tidak bisa diubah dari kode aplikasi) lewat Nginx `location /apps/<slug>/ { fastcgi_pass unix:/run/php/<slug>.sock; }`, atau satu container per aplikasi. Ini butuh perubahan di `AppEngineService::writeRuntime` (membuat pool + reload FPM) dan belum dikerjakan/diuji.

## E. Jika upload gagal
- `config/cloud.php` → `'debug' => true` membuat pesan error server tampil di layar (mis. "Kesalahan server: ... [Berkas.php:123]"). Setelah stabil, ubah ke `false`.
- Pesan jelas untuk: ekstensi `zip`/`fileinfo` belum aktif, folder `apps/` atau `storage/` tidak bisa ditulis, `config/database.php` hilang.
- Log lengkap: XAMPP `C:\xampp\apache\logs\error.log` (cari `[gametab]`).

- Setelah mengubah `config/cloud.php`, tunggu ±3 detik (cache PHP) atau restart Apache sebelum mencoba lagi.
- Kode project TIDAK boleh memakai akun `root` untuk koneksi database; pakai `INFIRO_DB_HOST/NAME/USER/PASS` atau `mysqli_connect()` tanpa argumen.

## F. Aplikasi terbuka tapi login/register "tidak dapat terhubung ke server"
Buka aplikasi di Play Store → tombol DB → login Admin DB → tab **Cek koneksi** → Jalankan cek. Hasilnya menunjukkan: database aplikasi, status HTTP halaman utama, error PHP terakhir (mis. `Unknown database 'chatcuy'`), dan baris kode yang menulis pengaturan koneksi langsung.
Penyebab tersering: project masih memakai `root` / nama database sendiri. Ganti file koneksi project dengan konstanta server:
```php
$pdo  = new PDO('mysql:host='.INFIRO_DB_HOST.';dbname='.INFIRO_DB_NAME.';charset=utf8mb4', INFIRO_DB_USER, INFIRO_DB_PASS);
$conn = new mysqli(INFIRO_DB_HOST, INFIRO_DB_USER, INFIRO_DB_PASS, INFIRO_DB_NAME);
```
lalu Update Aplikasi (ZIP baru). Tabel dibuat dari `database.sql` hanya saat upload pertama; untuk perubahan tabel pakai `update.sql` atau konsol SQL di Admin DB.
`config/cloud.php` → `app_compat => true` mengizinkan localStorage/cookie/fetch di aplikasi (diperlukan banyak project); `false` = lebih ketat.

## G. Aturan ZIP (ringkas)
- `index.php` di tingkat paling atas ZIP. Satu atau beberapa folder pembungkus (`chatcuy/` atau `chatcuy/chatcuy/`) otomatis dibuang.
- `database.sql` di tingkat paling atas = skema yang diimpor otomatis saat unggah pertama (baris `CREATE DATABASE`/`USE` dilewati). File SQL di subfolder (mis. `database/x.sql`) TIDAK diimpor.
- `.htaccess` developer tidak dijalankan. Bila isinya hanya aturan aman (tolak akses / matikan eksekusi PHP), server membuat versi buatannya sendiri di folder yang sama. Aturan lain diabaikan.
- Folder `uploads/` dan `data/` otomatis tanpa eksekusi script dan tidak ikut tertimpa saat update.
- **Update tidak menghapus data.** `database.sql` pada Update hanya diimpor bila database aplikasi masih KOSONG (tanpa tabel). Jika sudah ada tabel, file itu diabaikan; ubah tabel lewat `update.sql` atau konsol SQL.
- **Login/register "gagal di server"** biasanya = tabel belum ada: tab *Cek koneksi* menampilkan jumlah tabel dan error PHP terakhir.
