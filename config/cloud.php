<?php
// Pengaturan INFIRO CLOUD (folder ini tidak bisa diakses dari web).
return [
    'debug'            => false,      // false untuk online (tidak membocorkan detail error ke pengunjung). Ubah true sementara bila perlu mencari masalah
    'db_mode'          => 'shared',   // 'shared' = aplikasi PHP memakai database GameTab sendiri (cocok untuk InfinityFree; tabel aplikasi sebaiknya berawalan unik, mis. chatcuy_). 'own' = database terpisah per aplikasi (butuh hak CREATE USER: hanya XAMPP/VPS)
    'allow_open_root'  => false,      // wajib false bila online
    'app_compat'       => true,       // aplikasi PHP boleh pakai localStorage/cookie/fetch seperti website biasa (hanya untuk aplikasi yang disetujui admin)
    'require_approval' => true,       // aplikasi PHP & update PHP baru tayang setelah disetujui admin/dosen (SANGAT disarankan)
    'admin_usernames'  => ['mikasa'],   // username yang otomatis jadi ADMIN (bisa menyetujui aplikasi PHP). Ganti dengan username admin/dosen Anda
    'max_zip'          => 20971520,   // 20 MB per ZIP
    'max_unzipped'     => 83886080,   // 80 MB setelah diekstrak (anti ZIP bomb)
    'max_files'        => 1500,
    'quota'            => 157286400,  // 150 MB penyimpanan per aplikasi PHP
];
