# Panduan Hosting di InfinityFree

Semua nama folder & file sudah **huruf kecil** (`app/core`, `app/services`, `app/repositories`, `app/games`) sehingga aman di server Linux yang case-sensitive. Autoloader (`app/bootstrap.php`) juga otomatis mengubah nama class ke huruf kecil.

## Langkah
1. Daftar di infinityfree.com -> buat akun hosting (dapat domain gratis).
2. Client Area -> **MySQL Databases** -> buat database. Catat: hostname (`sqlXXX.infinityfree.com`), nama DB (`if0_...`), user, password. Port selalu **3306**.
3. Buka **phpMyAdmin** database itu -> **Import** -> pilih `database/gametab_os.sql` (struktur + akun dummy).
4. Salin `config/database.example.php` menjadi `config/database.php` dan isi dengan data di atas (file ini jangan di-commit ke GitHub).
5. Upload **isi** folder proyek ke `htdocs/` sehingga `htdocs/index.php` ada.
6. Buka website, masuk dengan akun dummy (lihat `readme.md`).

## Catatan
- Folder `storage/` dan `apps/` dibuat otomatis; bila ada error "tidak bisa ditulis", set permission folder tersebut ke 755/775 lewat File Manager.
- Kamera butuh HTTPS: akses lewat `https://`.
- Fitur **aplikasi PHP buatan pengguna** berjalan dalam **mode database bersama** (`'db_mode' => 'shared'` di `config/cloud.php`), karena InfinityFree tidak mengizinkan `CREATE DATABASE`/`CREATE USER`. Aplikasi memakai database GameTab yang sama; tabel aplikasi harus berawalan unik (contoh ChatCuy: `chatcuy_`). Konsekuensinya: Admin DB di Developer Center dinonaktifkan (gunakan phpMyAdmin), backup hanya menyimpan file (bukan isi database), dan SQL dari aplikasi yang menyentuh tabel inti GameTab ditolak. Di XAMPP/VPS bisa kembali ke `'db_mode' => 'own'`.
- InfinityFree membatasi ukuran upload (sekitar 10 MB per file) dan hits harian; video besar bisa gagal.
- Jika halaman kosong/500, ubah `debug` di `config/cloud.php` menjadi `true` sementara untuk melihat penyebabnya.

## Mengunggah ChatCuy
Gunakan `chatcuy-infiro.zip` (file langsung di akar ZIP, tanpa folder pembungkus). Versi ini sudah menghapus `inc/pdf_tools.php` (butuh program luar yang tidak ada di InfinityFree; perintah PDF di bot otomatis nonaktif) dan menambahkan pembacaan kredensial dari `.infiro_env.php`. Tabel `chatcuy_*` dibuat otomatis saat pertama dipakai.
Peringatan keamanan: tanpa `open_basedir`, kode PHP aplikasi secara teknis bisa membaca `config/database.php`. Biarkan `require_approval` = true dan hanya setujui aplikasi yang Anda percayai.
