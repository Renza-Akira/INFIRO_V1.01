<?php
// CONTOH konfigurasi database. Salin file ini menjadi config/database.php lalu isi nilainya.
// JANGAN pernah meng-commit config/database.php (sudah masuk .gitignore).
return [
    'host' => '127.0.0.1',               // hosting: hostname MySQL dari panel, mis. sqlXXX.infinityfree.com
    'port' => 3306,
    'name' => 'gametab_os',              // hosting: nama database lengkap dengan prefix, mis. if0_XXXXXXXX_nama
    'user' => 'root',                    // hosting: user MySQL dari panel
    'pass' => '',                        // hosting: password MySQL dari panel
];
