<?php
// Konfigurasi ChatCuy.
// Di GameTab OS (INFIRO) konstanta INFIRO_DB_* diisi otomatis oleh server.
// Di luar GameTab (dijalankan sendiri), nilai dibaca dari environment variable / default lama.
return [
    'db' => [
        'host' => defined('INFIRO_DB_HOST') ? INFIRO_DB_HOST : (getenv('CHATCUY_DB_HOST') ?: '127.0.0.1'),
        'port' => defined('INFIRO_DB_PORT') ? (int)INFIRO_DB_PORT : (int)(getenv('CHATCUY_DB_PORT') ?: 3307), // ganti 3307 jika MySQL XAMPP Anda memakai port lain
        'name' => defined('INFIRO_DB_NAME') ? INFIRO_DB_NAME : (getenv('CHATCUY_DB_NAME') ?: 'chatcuy'),
        'user' => defined('INFIRO_DB_USER') ? INFIRO_DB_USER : (getenv('CHATCUY_DB_USER') ?: 'root'),
        'pass' => defined('INFIRO_DB_PASS') ? INFIRO_DB_PASS : (getenv('CHATCUY_DB_PASS') ?: ''),
    ],
    'online_window'     => 25,     // detik: dianggap online jika heartbeat <= nilai ini
    'typing_window'     => 5,      // detik: indikator mengetik
    'rate_limit'        => 15,     // maks pesan per 10 detik per pengguna
    'max_message_len'   => 4000,
    'delete_all_window' => 172800, // detik (2 hari): batas "hapus untuk semua orang"
];
