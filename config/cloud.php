<?php
// Pengaturan INFIRO CLOUD (folder ini tidak bisa diakses dari web).
return [
    'debug'            => true,       // tampilkan penyebab error server di layar (matikan = false setelah semuanya stabil)
    'allow_open_root'  => true,       // true = boleh jalan walau MySQL root TANPA password (default XAMPP; HANYA demo lokal). Wajib false bila online
    'app_compat'       => true,       // true = aplikasi PHP boleh pakai localStorage/cookie/fetch seperti website biasa (diperlukan banyak project). Kurang ketat; hanya untuk aplikasi yang sudah disetujui admin
    'require_approval' => true,       // aplikasi PHP & update PHP baru tayang setelah disetujui admin/dosen (SANGAT disarankan)
    'max_zip'          => 20971520,   // 20 MB per ZIP
    'max_unzipped'     => 83886080,   // 80 MB setelah diekstrak (anti ZIP bomb)
    'max_files'        => 1500,
    'quota'            => 157286400,  // 150 MB penyimpanan per aplikasi PHP
];
