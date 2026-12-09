# ChatCuy (Tahap 1)

Aplikasi chat mandiri (PHP + MySQL + JS), terpisah dari gametab-os.

## Pasang di XAMPP
1. Salin folder `chatcuy` ke `C:\xampp\htdocs\chatcuy`.
2. Nyalakan Apache dan MySQL di XAMPP.
3. Buka http://localhost/phpmyadmin -> tab **Import** -> pilih `database/chatcuy.sql` -> **Kirim**.
   (File ini membuat database `chatcuy` sendiri, tidak menyentuh `gametab_os`.)
4. Jika MySQL XAMPP Anda memakai port 3307, ubah `port` di `inc/config.php`.
5. Buka http://localhost/chatcuy/

## Menguji dua pengguna
Cookie login dibagi antar tab di satu browser. Pakai dua browser berbeda,
atau satu jendela biasa + satu jendela Incognito.

## Struktur
- `index.php` halaman aplikasi, `assets/` CSS + JS
- `api/` endpoint JSON (auth, users, conversations, messages, sync)
- `inc/` konfigurasi dan library (diblokir dari akses web lewat .htaccess)
- `database/chatcuy.sql` skema lengkap (sudah termasuk tabel grup, story, komunitas, lampiran)

## Di GameTab OS (INFIRO Play Store)
`database.sql` di folder utama dipakai otomatis saat unggah pertama (tabel dibuat di database aplikasi).
Koneksi database memakai konstanta `INFIRO_DB_*` yang diisi server (lihat `inc/config.php`).
