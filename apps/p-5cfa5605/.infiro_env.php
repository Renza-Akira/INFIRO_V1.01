<?php
define('INFIRO_DB_HOST', '127.0.0.1'); define('INFIRO_DB_PORT', 3307); define('INFIRO_DB_NAME', 'if25c_app_34'); define('INFIRO_DB_USER', 'ifa_34'); define('INFIRO_DB_PASS', '2819db16f3f873a974cb029c');
// Aplikasi berjalan di iframe sandbox (origin 'null'): izinkan fetch/AJAX ke aplikasi sendiri.
header('Access-Control-Allow-Origin: null'); header('Access-Control-Allow-Credentials: true'); header('Access-Control-Allow-Headers: Content-Type, X-Requested-With'); header('Vary: Origin');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }
