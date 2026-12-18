<?php
/** Pengerasan keamanan: header HTTP, CSP, dan pembersih teks. Dipanggil dari bootstrap.php dan index.php/tablet.php. */
function sec_headers(bool $page = false): void {
    if (headers_sent()) return;
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Permissions-Policy: camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), serial=()');
    if (!empty($_SERVER['HTTPS'])) header('Strict-Transport-Security: max-age=15552000');
    if ($page) { // halaman utama: hanya skrip dari situs sendiri (menahan injeksi <script>, onerror=, javascript:, dll.)
        $nonce = $GLOBALS['csp_nonce'] ?? ($GLOBALS['csp_nonce'] = base64_encode(random_bytes(16)));
        header("Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-$nonce'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob: data:; font-src 'self' data:; connect-src 'self' blob: data: https://api.open-meteo.com; frame-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    }
}
function csp_nonce(): string { return (string)($GLOBALS['csp_nonce'] ?? ''); }
/** Teks nama/label dari pengguna: buang karakter kontrol & pengecoh arah teks, rapikan spasi, tolak tanda < dan >. */
function safe_text(string $v, int $max, string $label): string {
    $v = preg_replace('/[\x{0000}-\x{001F}\x{007F}\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2066}-\x{2069}\x{FEFF}]/u', '', $v) ?? '';
    $v = trim(preg_replace('/\s{2,}/u', ' ', $v) ?? '');
    if ($v === '' || mb_strlen($v) > $max) throw new App\Core\ApiException("$label 1-$max karakter", 422);
    if (preg_match('/[<>]/', $v)) throw new App\Core\ApiException("$label tidak boleh memuat tanda < atau >", 422);
    return $v;
}
