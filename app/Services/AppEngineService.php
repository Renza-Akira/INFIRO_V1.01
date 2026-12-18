<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\{CloudRepository,NotificationRepository};
use PDO;
/**
 * INFIRO APP ENGINE (mode terbatas): memasang aplikasi PHP dari ZIP ke apps/<slug>/ dengan database MySQL & akun DB sendiri.
 * Isolasi di sini BEST-EFFORT (validasi ZIP, pemindaian kode, open_basedir, sesi terpisah, hak DB minimum, persetujuan admin).
 * Isolasi penuh (proses/pengguna OS terpisah) butuh PHP-FPM pool atau container di VPS.
 */
final class AppEngineService {
    const BAD_EXT = ['phtml', 'phar', 'pht', 'php3', 'php4', 'php5', 'php7', 'php8', 'phps', 'shtml', 'cgi', 'pl', 'py', 'sh', 'bat', 'cmd', 'exe', 'dll', 'so', 'asp', 'aspx', 'jsp', 'htaccess'];
    const RT = 3; // versi template runtime; naik => aplikasi lama diperbarui otomatis (bukan dianggap tamper)
    const KEEP = ['uploads', 'data']; // folder isi pengguna aplikasi: tidak pernah ditimpa saat update
    private array $cfg;
    public function __construct(private CloudRepository $c, private NotificationRepository $notif) {
        $this->cfg = (is_file($f = __DIR__ . '/../../config/cloud.php') ? (array)require $f : []) + ['require_approval' => true, 'allow_open_root' => false, 'debug' => false, 'app_compat' => false, 'db_mode' => 'own', 'max_zip' => 20971520, 'max_unzipped' => 83886080, 'max_files' => 1500, 'quota' => 157286400];
    }
    public function cfg(string $k) { return $this->cfg[$k]; }
    /** Mode 'shared' (hosting gratis tanpa CREATE USER): aplikasi PHP memakai database GameTab sendiri, bukan database terpisah. */
    public function shared(): bool { return ($this->cfg['db_mode'] ?? 'own') === 'shared'; }
    /** Tabel inti GameTab: tidak boleh disentuh SQL kiriman aplikasi pada mode shared. */
    const CORE_TABLES = ['achievements','app_audit_logs','app_databases','app_sessions','app_versions','device_locks','device_profiles','device_settings','game_project_versions','game_projects','game_reviews','game_saves','game_shared_storage','game_statistics','games','leaderboard_scores','login_history','notifications','schema_meta','user_achievements','user_events','user_files','user_game_installs','user_game_storage','user_notes','user_settings','users'];
    /** Kredensial DB efektif: pada mode shared selalu dibaca langsung dari config/database.php (tidak disimpan salinannya). */
    private function creds(array $i): array {
        if (!$this->shared()) return $i;
        $d = require __DIR__ . '/../../config/database.php'; return ['db_name' => $d['name'], 'db_user' => $d['user'], 'db_pass' => $d['pass']] + $i;
    }
    public function root(): string { $r = realpath(__DIR__ . '/../..') . '/apps'; if (!is_dir($r)) @mkdir($r, 0775, true);
        foreach (['/.htaccess' => "<IfModule mod_autoindex.c>\n  IndexIgnore *\n</IfModule>\n", '/_sess/.htaccess' => $this->htTemplate('deny'), '/_stage/.htaccess' => $this->htTemplate('deny')] as $f => $t) { if (!is_dir(dirname($r . $f))) @mkdir(dirname($r . $f), 0775, true); if (!is_file($r . $f)) file_put_contents($r . $f, $t); }
        return $r; }
    public function dir(string $slug): string { return $this->root() . '/' . $slug; }
    /** Akun MySQL root tanpa password = aplikasi PHP bisa menguasai semua database. Tolak mengaktifkan PHP selama ini terjadi. */
    public function rootOpen(): bool {
        if ($this->shared()) return false; // hosting bersama: akun root tidak dipakai
        $d = require __DIR__ . '/../../config/database.php';
        try { new PDO("mysql:host={$d['host']};port={$d['port']}", 'root', '', [PDO::ATTR_TIMEOUT => 2, PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]); return true; } catch (\Throwable $e) { return false; }
    }
    private function mustBeSafe(): void { if (!$this->cfg['allow_open_root'] && $this->rootOpen()) throw new ApiException('Server belum aman untuk aplikasi PHP: akun MySQL "root" masih tanpa password. Beri password root (lalu isi config/database.php) terlebih dahulu.', 409); }
    // ---------------------------------------------------------------- validasi
    /** Isi .htaccess buatan server untuk folder yang dilindungi developer: 'deny' (tolak semua akses web) atau 'noexec' (tanpa eksekusi script). */
    public function htTemplate(string $kind): string {
        $deny = "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n";
        if ($kind === 'deny') return $deny;
        $t = "<IfModule mod_autoindex.c>\n  IndexIgnore *\n</IfModule>\n<FilesMatch \"\\.(php[0-9]?|phtml|phar|pl|py|cgi|sh)$\">\n" . preg_replace('/^/m', '  ', $deny) . "</FilesMatch>\n";
        foreach (['mod_php.c', 'mod_php7.c', 'mod_php8.c'] as $m) $t .= "<IfModule $m>\n  php_flag engine off\n</IfModule>\n";
        return $t;
    }
    /** .htaccess developer hanya diterjemahkan bila SELURUH barisnya aman. null = diabaikan. */
    public function htKind(string $c): ?string {
        if (hash_equals($this->htTemplate('deny'), $c)) return 'deny'; // file buatan server sendiri selalu dikenali
        if (hash_equals($this->htTemplate('noexec'), $c)) return 'noexec';
        $deny = $noexec = false;
        foreach (preg_split('/\r?\n/', $c) as $l) { $l = trim($l); if ($l === '' || $l[0] === '#') continue;
            if (preg_match('/^<\/?IfModule\s*[!\w.]*>$/i', $l) || preg_match('/^(Options\s+-Indexes|IndexIgnore\s+\*)$/i', $l)) continue;
            if (preg_match('/^(Require\s+all\s+denied|Deny\s+from\s+all)$/i', $l)) { $deny = true; continue; }
            if (preg_match('/^php_flag\s+engine\s+off$/i', $l)) { $noexec = true; continue; }
            return null; }
        return $deny ? 'deny' : ($noexec ? 'noexec' : null);
    }
    private function writeHt(string $base, array $ht): void {
        foreach ($ht as $dir => $kind) { if ($dir === '.' || $dir === '') continue; $d = $base . '/' . $dir; if (!is_dir($d)) mkdir($d, 0775, true); $f = "$d/.htaccess"; if (is_file($f)) @chmod($f, 0644); file_put_contents($f, $this->htTemplate($kind)); @chmod($f, 0444); }
    }
    /** Periksa kebutuhan server; pesan menjelaskan cara memperbaikinya (umum di XAMPP). */
    public function preflight(bool $needZip): void {
        if (!class_exists('finfo')) throw new ApiException('Ekstensi PHP "fileinfo" belum aktif. Buka php.ini (XAMPP: C:\\xampp\\php\\php.ini), hapus tanda ; pada baris extension=fileinfo, lalu restart Apache.', 500);
        if ($needZip && !class_exists('ZipArchive')) throw new ApiException('Ekstensi PHP "zip" belum aktif. Buka php.ini (XAMPP: C:\\xampp\\php\\php.ini), hapus tanda ; pada baris extension=zip, lalu restart Apache.', 500);
        $app = dirname($this->root()); foreach ([$this->root(), $app . '/storage'] as $d) { if (!is_dir($d)) @mkdir($d, 0775, true); if (!is_dir($d) || !is_writable($d)) throw new ApiException('Folder tidak bisa ditulis oleh server web: ' . $d . ' (beri izin tulis pada folder apps/ dan storage/).', 500); }
        if (!is_file($app . '/config/database.php')) throw new ApiException('config/database.php tidak ditemukan', 500);
    }
    public function meta(array $p): array {
        $name = trim((string)($p['name'] ?? '')); $genre = (string)($p['genre'] ?? ''); $desc = trim((string)($p['description'] ?? '')); $ver = trim((string)($p['version'] ?? '1.0'));
        if ($name === '' || mb_strlen($name) > 40) throw new ApiException('Nama aplikasi 1-40 karakter', 422);
        if (!in_array($genre, StoreService::GENRES, true)) throw new ApiException('Genre tidak valid', 422);
        if (mb_strlen($desc) > 200) throw new ApiException('Deskripsi maksimal 200 karakter', 422);
        return [$name, $genre, $desc, $this->ver($ver)];
    }
    public function ver(string $v): string { if (!preg_match('/^\d{1,3}(\.\d{1,3}){0,2}$/', $v)) throw new ApiException('Versi harus berformat angka, contoh 1.0 atau 1.2.3', 422); return $v; }
    /** @return array{map:array<int,array{0:string,1:string}>,total:int} index zip => [nama asli, nama bersih] */
    public function inspect(string $path, bool $index = true): array {
        if (filesize($path) > $this->cfg['max_zip']) throw new ApiException('ZIP maksimal ' . round($this->cfg['max_zip'] / 1048576) . ' MB', 413);
        $z = new \ZipArchive; if ($z->open($path, \ZipArchive::CHECKCONS) !== true) throw new ApiException('File bukan ZIP yang valid', 415);
        if ($z->numFiles < 1 || $z->numFiles > $this->cfg['max_files']) { $z->close(); throw new ApiException('Jumlah file dalam ZIP harus 1-' . $this->cfg['max_files'], 422); }
        $files = []; $total = 0; $htRaw = [];
        for ($i = 0; $i < $z->numFiles; $i++) {
            $st = $z->statIndex($i); $orig = $st['name']; $n = str_replace('\\', '/', $orig);
            if ($n === '' || str_contains($n, "\0") || $n[0] === '/' || preg_match('#(^|/)\.\.(/|$)#', $n) || preg_match('#^[A-Za-z]:#', $n)) { $z->close(); throw new ApiException('ZIP berisi path berbahaya: ' . mb_substr($n, 0, 60), 422); }
            if (str_starts_with($n, '__MACOSX/') || preg_match('#(^|/)(\.DS_Store|Thumbs\.db)$#', $n)) continue;
            $z->getExternalAttributesIndex($i, $os, $attr);
            if ($os === \ZipArchive::OPSYS_UNIX && ((($attr >> 16) & 0170000) === 0120000)) { $z->close(); throw new ApiException('ZIP berisi symlink (tidak diizinkan)', 422); }
            if (substr($n, -1) === '/') continue;
            if (basename($n) === '.htaccess' && $st['size'] <= 2048) $htRaw[$i] = [$n, (string)$z->getFromIndex($i)];
            if ($st['size'] > 20971520) { $z->close(); throw new ApiException('Ada file di ZIP yang lebih dari 20 MB: ' . mb_substr($n, 0, 60), 413); }
            $total += $st['size']; $files[$i] = [$orig, $n];
        }
        $z->close();
        if ($total > $this->cfg['max_unzipped']) throw new ApiException('Isi ZIP terlalu besar setelah diekstrak (maks ' . round($this->cfg['max_unzipped'] / 1048576) . ' MB)', 413);
        $prefix = ''; // buang folder pembungkus (juga yang bersarang: chatcuy/chatcuy/index.php) selama tidak ada file di tingkat atasnya
        while ($files) { $rest = array_map(fn($f) => substr($f[1], strlen($prefix)), $files); if (array_filter($rest, fn($r) => !str_contains($r, '/'))) break; $tops = array_values(array_unique(array_map(fn($r) => strtok($r, '/'), $rest))); if (count($tops) !== 1) break; $prefix .= $tops[0] . '/'; }
        $ht = [];
        foreach ($htRaw as [$hn, $hc]) { $hn = substr($hn, strlen($prefix)); if (($k = $this->htKind($hc)) !== null && dirname($hn) !== '.' && !preg_match('#(^|/)\.\.#', $hn)) $ht[dirname($hn)] = $k; }
        $map = []; $skipped = [];
        foreach ($files as $i => [$o, $n]) {
            $n = substr($n, strlen($prefix));
            if (preg_match('#(^|/)\.#', $n)) { $skipped[] = $n; continue; } // file/folder tersembunyi (.htaccess, .env, .git/...) diabaikan: server membuat pembatasnya sendiri
            $b = basename($n); $e = strtolower(pathinfo($b, PATHINFO_EXTENSION));
            if (in_array($e, self::BAD_EXT, true)) throw new ApiException('Jenis file tidak diizinkan: ' . mb_substr($n, 0, 60), 422);
            $map[$i] = [$o, $n];
        }
        $names = array_column($map, 1);
        if ($index && !in_array('index.php', $names, true)) {
            $deep = array_values(array_filter($names, fn($x) => basename($x) === 'index.php'));
            throw new ApiException('ZIP harus punya index.php di folder utama.' . ($deep ? ' index.php ditemukan di "' . mb_substr($deep[0], 0, 60) . '": pindahkan isi folder itu ke tingkat paling atas ZIP, lalu kompres ulang.' : ' Tidak ada index.php sama sekali di ZIP.'), 422);
        }
        return ['map' => $map, 'ht' => $ht, 'skipped' => $skipped, 'total' => $total, 'sql' => in_array('database.sql', $names, true), 'migrate' => in_array('update.sql', $names, true)];
    }
    public function extract(string $zipPath, array $info, string $dest): void {
        $this->rm($dest); mkdir($dest, 0775, true); $z = new \ZipArchive; $z->open($zipPath); $sum = 0; $base = realpath($dest);
        try {
            foreach ($info['map'] as [$orig, $n]) {
                $t = $dest . '/' . $n; if (!is_dir(dirname($t))) mkdir(dirname($t), 0775, true);
                if (strpos((string)realpath(dirname($t)), $base) !== 0) throw new ApiException('Path ekstraksi tidak valid', 422);
                $in = $z->getStream($orig); $out = fopen($t, 'wb'); if (!$in || !$out) throw new ApiException('Gagal mengekstrak ZIP', 500);
                while (!feof($in)) { $b = fread($in, 65536); $sum += strlen($b); if ($sum > $this->cfg['max_unzipped']) throw new ApiException('Isi ZIP melebihi batas (ZIP bomb?)', 413); fwrite($out, $b); }
                fclose($in); fclose($out);
            }
        } catch (\Throwable $e) { $z->close(); $this->rm($dest); throw $e; }
        $z->close(); $this->writeHt($dest, $info['ht'] ?? []);
    }
    /** Pemindaian statis kode PHP. Menangkap pola yang jelas berbahaya; BUKAN jaminan keamanan (kode terobfuskasi bisa lolos -> tetap perlu tinjauan admin). */
    public function scan(string $dir): void {
        $rules = [
            '/(?<![>:\w$\\\\-])(exec|shell_exec|system|passthru|proc_open|popen|pcntl_\w+|eval|assert|create_function|dl|putenv|symlink|link|chmod|chown|chgrp|posix_\w+|apache_\w+|ftok|set_include_path|ini_restore|phpinfo|highlight_file|show_source|mail)\s*\(/i' => 'fungsi berbahaya',
            // Nama fungsi berbahaya hanya ditolak bila dipakai sebagai callable / dipindah ke variabel (bukan sekadar teks seperti 'system' pada pengaturan tema)
            '/(call_user_func(_array)?|forward_static_call(_array)?|array_map|array_filter|array_walk|array_reduce|usort|uasort|uksort|register_shutdown_function|is_callable)\s*\(\s*[\'"](exec|shell_exec|system|passthru|proc_open|popen|eval|assert)[\'"]|\$\w+\s*=\s*[\'"](exec|shell_exec|system|passthru|proc_open|popen|eval|assert)[\'"]\s*;|[\'"](exec|shell_exec|system|passthru|proc_open|popen|eval|assert)[\'"]\s*\)\s*\(/i' => 'nama fungsi berbahaya dipakai sebagai callable',
            '/ini_set\s*\(\s*[\'"](open_basedir|disable_functions|auto_prepend_file|doc_root|user_dir|session\.[a-z_]+)/i' => 'mengubah pengaturan PHP terlarang',
            '/(mysqli_connect|new\s+mysqli|new\s+PDO|mysql_connect)\s*\([^;]*[\'"]root[\'"]|\$(db_?user|user(name)?|dbuser|db_?username)\s*=\s*[\'"]root[\'"]/i' => 'memakai akun MySQL root (gunakan konstanta INFIRO_DB_HOST/NAME/USER/PASS)',
            '/gametab_os|\.htaccess|\.user\.ini|\/etc\/(passwd|shadow)|storage\/games|\.\.\/\.\./i' => 'mengakses sistem/area terlarang',
        ];
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $f) {
            if (!$f->isFile() || strtolower($f->getExtension()) !== 'php') continue;
            $code = (string)file_get_contents($f->getPathname(), false, null, 0, 2097152);
            foreach ($rules as $re => $why) if (preg_match($re, $code, $m, PREG_OFFSET_CAPTURE)) {
                $line = substr_count(substr($code, 0, $m[0][1]), "\n") + 1;
                throw new ApiException('Kode ditolak (' . $why . '): ' . str_replace($dir . '/', '', $f->getPathname()) . ' baris ' . $line . ' -> ' . mb_substr(trim($m[0][0]), 0, 30), 422);
            }
        }
    }
    // ---------------------------------------------------------------- database aplikasi
    private function provision(int $gid): array {
        if ($this->shared()) { $d = require __DIR__ . '/../../config/database.php'; return ['db_name' => (string)$d['name'], 'db_user' => (string)$d['user'], 'db_pass' => '(shared)']; } // tidak membuat apa pun
        $n = sprintf('%02d', $gid); $name = "if25c_app_$n"; $user = "ifa_$n"; $pass = bin2hex(random_bytes(12)); $db = $this->c->pdo();
        try {
            $db->exec("CREATE DATABASE IF NOT EXISTS `$name` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
            foreach (['localhost', '127.0.0.1'] as $h) { $db->exec("CREATE USER IF NOT EXISTS '$user'@'$h' IDENTIFIED BY '$pass'"); $db->exec("ALTER USER '$user'@'$h' IDENTIFIED BY '$pass'"); $db->exec("GRANT ALL PRIVILEGES ON `$name`.* TO '$user'@'$h'"); }
        } catch (\Throwable $e) { error_log('[infiro] provision: ' . $e->getMessage()); throw new ApiException('Server belum mengizinkan pembuatan database terpisah (akun MySQL GameTab butuh hak CREATE USER & GRANT).', 500); }
        return ['db_name' => $name, 'db_user' => $user, 'db_pass' => $pass];
    }
    public function appPdo(array $i): PDO {
        $d = require __DIR__ . '/../../config/database.php'; $i = $this->creds($i);
        return new PDO("mysql:host={$d['host']};port={$d['port']};dbname={$i['db_name']};charset=utf8mb4", $i['db_user'], $i['db_pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_TIMEOUT => 5]);
    }
    /** Mode shared: tolak SQL yang menyentuh tabel inti GameTab atau memakai fitur berbahaya. */
    private function guardSharedSql(string $st): void {
        $core = implode('|', self::CORE_TABLES);
        $bad = preg_match('/^(PREPARE|EXECUTE|CALL|HANDLER|DELIMITER)\b|^CREATE\s+(DEFINER\s*=\s*\S+\s+)?(TRIGGER|PROCEDURE|FUNCTION|EVENT)\b|\b(LOAD\s+DATA|INTO\s+(OUTFILE|DUMPFILE)|LOAD_FILE)\b/i', $st)
            || preg_match('/\b(?:FROM|JOIN|INTO|TABLE|UPDATE|REFERENCES|EXISTS|ON)\s+`?(?:[\w$]+`?\s*\.\s*`?)?(' . $core . ')`?(?![\w$])/i', $st)
            || (preg_match('/^(DROP|TRUNCATE|RENAME|ALTER|LOCK)\b/i', $st) && preg_match('/(?<![\w$])(' . $core . ')(?![\w$])/i', $st));
        if ($bad) throw new ApiException('SQL ditolak pada mode database bersama (menyentuh tabel inti GameTab atau memakai fitur terlarang): ' . mb_substr(preg_replace('/\s+/', ' ', $st), 0, 60), 422);
    }
    private function importSql(array $info, string $sql): void {
        $pdo = $this->appPdo($info); $sql = preg_replace('/^\xEF\xBB\xBF/', '', $sql);
        foreach (preg_split('/;[ \t]*\r?\n/', $sql . "\n") as $st) {
            $st = trim(preg_replace('/^\s*--.*$/m', '', $st)); if ($st === '' || preg_match('/^(CREATE\s+DATABASE|USE|DROP\s+DATABASE|GRANT|SET\s+PASSWORD|CREATE\s+USER)\b/i', $st)) continue;
            if ($this->shared()) $this->guardSharedSql($st);
            try { $pdo->exec($st); } catch (\Throwable $e) { throw new ApiException('Gagal menjalankan SQL: ' . mb_substr(preg_replace('/\s+/', ' ', $e->getMessage()), 0, 160), 422); }
        }
    }
    private function runSqlFile(array $info, string $file): void { if (is_file($file)) { if (filesize($file) > 5242880) throw new ApiException('File SQL maksimal 5 MB', 413); $this->importSql($info, (string)file_get_contents($file)); @unlink($file); } }
    private function dropDb(array $i): void {
        $m = require __DIR__ . '/../../config/database.php'; if ($this->shared() || ($i['db_name'] ?? '') === ($m['name'] ?? null)) return; // JANGAN PERNAH menghapus database utama GameTab
        try { $db = $this->c->pdo(); $db->exec('DROP DATABASE IF EXISTS `' . str_replace('`', '', $i['db_name']) . '`'); foreach (['localhost', '127.0.0.1'] as $h) $db->exec("DROP USER IF EXISTS '{$i['db_user']}'@'$h'"); } catch (\Throwable $e) { error_log('[infiro] drop: ' . $e->getMessage()); }
    }
    /** Isi file runtime yang seharusnya ada: batas open_basedir, sesi terpisah, kredensial DB (konstanta INFIRO_DB_* & default mysqli). */
    private function runtimeFiles(string $slug, array $i): array {
        $dir = $this->dir($slug); $sess = $this->root() . "/_sess/$slug"; if (!is_dir($sess)) mkdir($sess, 0770, true);
        $d = require __DIR__ . '/../../config/database.php'; $dirR = realpath($dir); $i = $this->creds($i);
        $env = <<<'PHPENV'
<?php
define('INFIRO_DB_HOST', %s); define('INFIRO_DB_PORT', %d); define('INFIRO_DB_NAME', %s); define('INFIRO_DB_USER', %s); define('INFIRO_DB_PASS', %s);
// Aplikasi berjalan di iframe sandbox (origin 'null'): izinkan fetch/AJAX ke aplikasi sendiri.
header('Access-Control-Allow-Origin: null'); header('Access-Control-Allow-Credentials: true'); header('Access-Control-Allow-Headers: Content-Type, X-Requested-With'); header('Vary: Origin');
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') { http_response_code(204); exit; }

PHPENV;
        $ini = ['open_basedir' => $dirR . '/' . PATH_SEPARATOR . realpath($sess) . '/', 'auto_prepend_file' => "$dirR/.infiro_env.php", 'session.name' => 'IFA' . substr(md5($slug), 0, 10), 'session.save_path' => realpath($sess),
            'log_errors' => '1', 'error_log' => realpath($sess) . '/php-error.log', 'upload_max_filesize' => '5M', 'post_max_size' => '8M', 'max_execution_time' => '20', 'memory_limit' => '64M', 'display_errors' => '0', 'allow_url_include' => '0',
            'mysqli.default_host' => $d['host'], 'mysqli.default_user' => $i['db_user'], 'mysqli.default_pw' => $i['db_pass'], 'mysqli.default_port' => (string)$d['port']];
        $hta = "<IfModule mod_autoindex.c>\n  IndexIgnore *\n</IfModule>\n<FilesMatch \"^\\.|\\.(sql|log|bak|md)$\">\n  <IfModule mod_authz_core.c>\n    Require all denied\n  </IfModule>\n  <IfModule !mod_authz_core.c>\n    Deny from all\n  </IfModule>\n</FilesMatch>\n"; $ui = '';
        foreach (['mod_php.c', 'mod_php7.c', 'mod_php8.c'] as $m) { $hta .= "<IfModule $m>\n"; foreach ($ini as $k => $v) $hta .= "  php_value $k \"" . str_replace('\\', '/', (string)$v) . "\"\n"; $hta .= "</IfModule>\n"; }
        foreach ($ini as $k => $v) $ui .= "$k=\"" . str_replace('\\', '/', (string)$v) . "\"\n";
        return ['.htaccess' => $hta, '.user.ini' => $ui, '.infiro_env.php' => sprintf($env, var_export((string)$d['host'], true), (int)$d['port'], var_export($i['db_name'], true), var_export($i['db_user'], true), var_export($i['db_pass'], true))];
    }
    public function writeRuntime(string $slug, array $i): void {
        $dir = $this->dir($slug);
        foreach ($this->runtimeFiles($slug, $i) as $n => $t) { if (is_file("$dir/$n")) @chmod("$dir/$n", 0644); file_put_contents("$dir/$n", $t); @chmod("$dir/$n", 0444); }
        foreach (self::KEEP as $k) if (is_dir("$dir/$k") && !is_file("$dir/$k/.htaccess")) $this->writeHt($dir, [$k => 'noexec']);
        $this->c->run('UPDATE app_databases SET rt_ver=? WHERE game_id=(SELECT id FROM games WHERE slug=?)', [self::RT, $slug]); // read-only: kode aplikasi tidak bisa menimpa batasan secara polos
    }
    /** Deteksi: file pembatas berubah / ada .htaccess|.user.ini di subfolder => pulihkan, bekukan aplikasi, catat audit. true = aman. */
    public function verifyRuntime(array $g): bool {
        $dbi = $this->c->dbInfo((int)$g['id']); $dir = $this->dir($g['slug']); if (!$dbi || !is_dir($dir)) return true; $bad = [];
        if ((int)($dbi['rt_ver'] ?? 1) < self::RT) { $this->writeRuntime($g['slug'], $dbi); return true; } // template diperbarui oleh sistem (bukan oleh aplikasi)
        foreach ($this->runtimeFiles($g['slug'], $dbi) as $n => $t) if (!is_file("$dir/$n") || !hash_equals($t, (string)file_get_contents("$dir/$n"))) $bad[] = $n;
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $f) if (in_array($f->getFilename(), ['.htaccess', '.user.ini'], true) && dirname($f->getPathname()) !== $dir && !($f->getFilename() === '.htaccess' && ($k = $this->htKind((string)file_get_contents($f->getPathname()))) !== null && hash_equals($this->htTemplate($k), (string)file_get_contents($f->getPathname())))) { $bad[] = substr($f->getPathname(), strlen($dir) + 1); @chmod($f->getPathname(), 0666); @unlink($f->getPathname()); }
        if (!$bad) return true;
        $this->writeRuntime($g['slug'], $dbi); $this->c->run("UPDATE games SET approval='rejected' WHERE id=?", [$g['id']]); $this->c->audit((int)$g['id'], null, 'app.tamper', implode(',', $bad));
        $this->notif->add((int)$g['owner_id'], 'system', 'Aplikasi dibekukan', $g['name'] . ' mengubah file pembatas server dan dibekukan. Hubungi admin untuk peninjauan.');
        foreach ($this->c->all("SELECT id FROM users WHERE role='admin'") as $a) $this->notif->add((int)$a['id'], 'system', 'Peringatan keamanan', $g['name'] . ' (' . $g['slug'] . ') mengubah file pembatas: ' . implode(', ', $bad) . '. Dibekukan; ganti password MySQL root bila ragu.');
        return false;
    }
    private function cover(?array $c): ?string {
        if (!$c || ($c['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return null;
        if ($c['error'] !== UPLOAD_ERR_OK || $c['size'] > StoreService::MAX_COVER) throw new ApiException('Gambar sampul maksimal 1 MB', 413);
        $e = strtolower(pathinfo($c['name'], PATHINFO_EXTENSION)); $fi = new \finfo(FILEINFO_MIME_TYPE);
        if (!isset(StoreService::COVER[$e]) || $fi->file($c['tmp_name']) !== StoreService::COVER[$e]) throw new ApiException('Sampul harus berupa PNG/JPG/WEBP yang valid', 415);
        $dir = __DIR__ . '/../../storage/games'; if (!is_dir($dir)) mkdir($dir, 0775, true); $n = 'c' . bin2hex(random_bytes(8)) . '.' . $e;
        if (!move_uploaded_file($c['tmp_name'], "$dir/$n")) throw new \RuntimeException('move sampul gagal'); return $n;
    }
    private function zipFile(?array $f): string { if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new ApiException('File ZIP wajib diunggah (maks ' . round($this->cfg['max_zip'] / 1048576) . ' MB)', 400); if (strtolower(pathinfo($f['name'], PATHINFO_EXTENSION)) !== 'zip') throw new ApiException('File harus berekstensi .zip', 415); return $f['tmp_name']; }
    // ---------------------------------------------------------------- alur utama
    public function createPhp(int $uid, array $p, array $files): string {
        $this->preflight(true);
        [$name, $genre, $desc, $ver] = $this->meta($p);
        $du = (string)($p['dev_user'] ?? ''); $dp = (string)($p['dev_pass'] ?? '');
        if (!preg_match('/^[A-Za-z0-9_]{3,30}$/', $du)) throw new ApiException('Username Admin DB 3-30 karakter (huruf, angka, _)', 422);
        if (strlen($dp) < 8) throw new ApiException('Password Admin DB minimal 8 karakter', 422);
        if ($dp !== (string)($p['dev_pass2'] ?? '')) throw new ApiException('Konfirmasi password Admin DB tidak sama', 422);
        $zip = $this->zipFile($files['game'] ?? null);
        $auto = !$this->cfg['require_approval']; if ($auto) $this->mustBeSafe();
        $info = $this->inspect($zip); $slug = 'p-' . bin2hex(random_bytes(4)); $stage = $this->root() . "/_stage/$slug"; $cover = null; $gid = 0; $dbi = null;
        try {
            $this->extract($zip, $info, $stage); $this->scan($stage);
            $cover = $this->cover($files['cover'] ?? null); $size = (int)filesize($zip); $pdo = $this->c->pdo();
            $this->c->run("INSERT INTO games(slug,name,genre,description,version,status,owner_id,kind,cover_name,size_bytes,app_type,approval,app_dir,version_code) VALUES(?,?,?,?,?,'active',?,'upload',?,?,'php',?,?,1)", [$slug, $name, $genre, $desc, $ver, $uid, $cover, $size, $auto ? 'approved' : 'pending', $slug]);
            $gid = (int)$pdo->lastInsertId(); $dbi = $this->provision($gid);
            $this->c->run('INSERT INTO app_databases(game_id,db_name,db_user,db_pass,dev_user,dev_pass_hash) VALUES(?,?,?,?,?,?)', [$gid, $dbi['db_name'], $dbi['db_user'], $dbi['db_pass'], $du, password_hash($dp, PASSWORD_DEFAULT)]);
            $this->runSqlFile($dbi, "$stage/database.sql"); @unlink("$stage/update.sql");
            if (!rename($stage, $this->dir($slug))) throw new \RuntimeException('rename gagal');
            $this->writeRuntime($slug, $dbi); $this->c->addVersion($gid, $ver, 1, 'Rilis pertama', $size, 'live', $uid);
            $this->c->audit($gid, $uid, 'app.create', "$name v$ver (php)" . ($info['skipped'] ? ' | diabaikan: ' . implode(',', array_slice($info['skipped'], 0, 8)) : ''));
            $this->notif->add($uid, 'system', 'Aplikasi PHP diunggah', $auto ? "$name sudah tayang di Play Store." : "$name menunggu persetujuan admin sebelum tayang.");
            return $slug;
        } catch (\Throwable $e) {
            $this->rm($stage); if ($gid) { $this->rm($this->dir($slug)); if ($dbi) $this->dropDb($dbi); $this->c->run('DELETE FROM games WHERE id=?', [$gid]); } if ($cover) @unlink(__DIR__ . "/../../storage/games/$cover");
            throw $e;
        }
    }
    /** Game HTML baru: catat nomor versi + riwayat. */
    public function registerHtml(int $uid, string $slug, string $ver): void { $g = $this->c->game($slug); $this->c->run('UPDATE games SET version=? WHERE id=?', [$ver, $g['id']]); $this->c->addVersion((int)$g['id'], $ver, 1, 'Rilis pertama', (int)$g['size_bytes'], 'live', $uid); $this->c->audit((int)$g['id'], $uid, 'app.create', $g['name'] . " v$ver (html)"); }
    /** Update tanpa menghapus aplikasi: database & folder uploads/ data/ dipertahankan. */
    public function update(int $uid, string $slug, array $p, array $files): array {
        $this->preflight(true);
        $g = $this->c->game($slug); if (!$g || $g['kind'] !== 'upload' || (int)$g['owner_id'] !== $uid) throw new ApiException('Hanya pengembang aplikasi ini yang dapat memperbarui', 403);
        $ver = $this->ver(trim((string)($p['version'] ?? ''))); $notes = trim((string)($p['notes'] ?? '')); if (mb_strlen($notes) > 300) throw new ApiException('Catatan rilis maksimal 300 karakter', 422);
        if ($ver === $g['version'] && $g['approval'] === 'approved') throw new ApiException('Nomor versi harus berbeda dari versi sekarang (' . $g['version'] . ')', 422);
        if ($g['approval'] !== 'approved') throw new ApiException('Aplikasi belum disetujui admin, belum bisa diperbarui', 409);
        if ($this->c->one("SELECT 1 FROM app_versions WHERE game_id=? AND status='pending'", [$g['id']])) throw new ApiException('Masih ada pembaruan yang menunggu persetujuan admin', 409);
        $code = $this->c->nextVersionCode((int)$g['id']);
        if ($g['app_type'] === 'html') {
            $f = $files['game'] ?? null; if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new ApiException('File game (.html) wajib diunggah', 400);
            if ($f['size'] > StoreService::MAX_HTML) throw new ApiException('File game maksimal 5 MB', 413);
            if (!in_array(strtolower(pathinfo($f['name'], PATHINFO_EXTENSION)), ['html', 'htm'], true)) throw new ApiException('File game harus berekstensi .html', 415);
            if (!in_array((new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']), ['text/html', 'text/plain', 'application/xhtml+xml'], true)) throw new ApiException('Isi file bukan HTML', 415);
            $dir = __DIR__ . '/../../storage/games'; $n = bin2hex(random_bytes(16)); if (!move_uploaded_file($f['tmp_name'], "$dir/$n.html")) throw new \RuntimeException('move gagal');
            $old = $g['file_name']; $this->c->run("UPDATE app_versions SET status='old' WHERE game_id=? AND status='live'", [$g['id']]);
            $this->c->run('UPDATE games SET file_name=?,version=?,version_code=?,size_bytes=? WHERE id=?', [$n, $ver, $code, (int)$f['size'], $g['id']]);
            $this->c->addVersion((int)$g['id'], $ver, $code, $notes, (int)$f['size'], 'live', $uid); if ($old) @unlink("$dir/$old.html");
            $this->announce($g, $ver); $this->c->audit((int)$g['id'], $uid, 'app.update', "v$ver (html)"); return ['status' => 'live', 'version' => $ver];
        }
        $zip = $this->zipFile($files['game'] ?? null); $info = $this->inspect($zip); $stage = $this->root() . '/_stage/' . $slug; $this->extract($zip, $info, $stage);
        try { $this->scan($stage); $dbi = $this->c->dbInfo((int)$g['id']);
            // database.sql hanya diimpor saat update bila database aplikasi masih KOSONG (tidak ada tabel) => aman, tidak menimpa data.
            $empty = ((int)$this->appPdo($dbi)->query('SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchColumn()) === 0;
            if ($empty && is_file("$stage/database.sql")) $this->runSqlFile($dbi, "$stage/database.sql");
            if ($info['migrate']) { $this->runSqlFile($dbi, "$stage/update.sql"); } @unlink("$stage/database.sql"); @unlink("$stage/update.sql"); }
        catch (\Throwable $e) { $this->rm($stage); throw $e; }
        $size = (int)filesize($zip); $auto = !$this->cfg['require_approval'];
        $this->c->addVersion((int)$g['id'], $ver, $code, $notes, $size, $auto ? 'live' : 'pending', $uid); $this->c->audit((int)$g['id'], $uid, 'app.update', "v$ver (php) " . ($auto ? 'live' : 'menunggu persetujuan'));
        if ($auto) { $this->mustBeSafe(); $this->promote((int)$g['id']); return ['status' => 'live', 'version' => $ver]; }
        return ['status' => 'pending', 'version' => $ver];
    }
    /** Tukar kode lama dengan staging yang disetujui. Folder uploads/ & data/ lama menang atas contoh dari ZIP. */
    private function promote(int $gid): void {
        $g = $this->c->one('SELECT * FROM games WHERE id=?', [$gid]); $v = $this->c->one("SELECT * FROM app_versions WHERE game_id=? AND status IN ('pending','live') ORDER BY version_code DESC LIMIT 1", [$gid]);
        $stage = $this->root() . '/_stage/' . $g['slug']; $dir = $this->dir($g['slug']); $old = $this->root() . '/_stage/old_' . $g['slug'];
        if (!is_dir($stage)) throw new ApiException('Berkas pembaruan tidak ditemukan', 404);
        try { $this->backup($gid, 'pre-update'); } catch (\Throwable $e) { error_log('[infiro] backup pre-update: ' . $e->getMessage()); }
        $this->rm($old); if (is_dir($dir) && !rename($dir, $old)) throw new \RuntimeException('rename lama gagal');
        if (!rename($stage, $dir)) { if (is_dir($old)) rename($old, $dir); throw new \RuntimeException('rename baru gagal'); }
        foreach (self::KEEP as $k) if (is_dir("$old/$k")) { $this->rm("$dir/$k"); rename("$old/$k", "$dir/$k"); }
        $this->writeRuntime($g['slug'], $this->c->dbInfo($gid)); $this->rm($old);
        $this->c->run("UPDATE app_versions SET status='old' WHERE game_id=? AND status='live' AND version_code<>?", [$gid, $v['version_code']]); $this->c->run("UPDATE app_versions SET status='live' WHERE id=?", [$v['id']]);
        $this->c->run('UPDATE games SET version=?,version_code=?,size_bytes=? WHERE id=?', [$v['version'], $v['version_code'], $v['size_bytes'], $gid]); $this->announce($g, $v['version']);
    }
    private function announce(array $g, string $ver): void { foreach ($this->c->installedUsers((int)$g['id']) as $u) if ((int)$u !== (int)$g['owner_id']) $this->notif->add((int)$u, 'update', 'Pembaruan ' . mb_substr($g['name'], 0, 40), "Versi $ver tersedia. Buka Play Store lalu tekan Update."); }
    public function review(int $adminId, string $slug, string $decision): ?string {
        $g = $this->c->game($slug); if (!$g || $g['app_type'] !== 'php') throw new ApiException('Aplikasi PHP tidak ditemukan', 404);
        $pend = $this->c->one("SELECT * FROM app_versions WHERE game_id=? AND status='pending'", [$g['id']]);
        if ($decision === 'approve') {
            $this->mustBeSafe();
            if ($pend) $this->promote((int)$g['id']); elseif ($g['approval'] !== 'approved') $this->c->run("UPDATE games SET approval='approved' WHERE id=?", [$g['id']]); else throw new ApiException('Tidak ada yang perlu disetujui', 409);
            $this->notif->add((int)$g['owner_id'], 'system', 'Disetujui admin', $g['name'] . ' sudah tayang' . ($pend ? ' (versi ' . $pend['version'] . ')' : '') . '.');
        } elseif ($decision === 'reject') {
            if ($pend) { $this->c->run("UPDATE app_versions SET status='rejected' WHERE id=?", [$pend['id']]); $this->rm($this->root() . '/_stage/' . $g['slug']); } else $this->c->run("UPDATE games SET approval='rejected' WHERE id=?", [$g['id']]);
            $this->notif->add((int)$g['owner_id'], 'system', 'Ditolak admin', $g['name'] . ' belum disetujui. Periksa kode lalu unggah ulang.');
        } else throw new ApiException('Keputusan tidak valid', 422);
        $this->c->audit((int)$g['id'], $adminId, 'app.review', $decision);
        return ($decision === 'approve' && $this->rootOpen()) ? 'Disetujui. PERINGATAN: MySQL root masih tanpa password; hanya aman untuk demo lokal.' : null;
    }
    /** Hapus total (kode + database + akun DB). Dipanggil hanya setelah verifikasi password Admin DB. */
    public function destroy(array $g): void {
        $dbi = $this->c->dbInfo((int)$g['id']); $this->rm($this->dir($g['slug'])); $this->rm($this->root() . '/_sess/' . $g['slug']); $this->rm($this->root() . '/_stage/' . $g['slug']);
        if ($dbi) $this->dropDb($dbi); if ($g['cover_name']) @unlink(__DIR__ . '/../../storage/games/' . $g['cover_name']);
        $this->c->audit((int)$g['id'], (int)$g['owner_id'], 'app.delete', $g['name']); $this->c->run('DELETE FROM games WHERE id=?', [$g['id']]);
    }
    // ---------------------------------------------------------------- backup & pemulihan (kode + database)
    public function backupDir(string $slug): string { $d = realpath(__DIR__ . '/../..') . '/storage/backups/' . $slug; if (!is_dir($d)) mkdir($d, 0775, true); return $d; }
    private function dump(array $i): string {
        if ($this->shared()) return "-- mode database bersama: isi database tidak ikut dicadangkan (gunakan ekspor phpMyAdmin)\n";
        $p = $this->appPdo($i); $o = "SET FOREIGN_KEY_CHECKS=0;\n";
        foreach ($p->query("SHOW FULL TABLES WHERE Table_type='BASE TABLE'")->fetchAll(PDO::FETCH_NUM) as [$t]) {
            $q = '`' . str_replace('`', '``', $t) . '`'; $o .= "DROP TABLE IF EXISTS $q;\n" . $p->query("SHOW CREATE TABLE $q")->fetch(PDO::FETCH_NUM)[1] . ";\n";
            foreach ($p->query("SELECT * FROM $q", PDO::FETCH_NUM) as $r) $o .= "INSERT INTO $q VALUES(" . implode(',', array_map(fn($v) => $v === null ? 'NULL' : $p->quote((string)$v), $r)) . ");\n";
        }
        return $o . "SET FOREIGN_KEY_CHECKS=1;\n";
    }
    /** Backup = ZIP berisi kode (tanpa file runtime) + __database.sql. Menyimpan 5 terakhir per aplikasi. */
    public function backup(int $gid, string $why = 'manual'): string {
        $g = $this->c->one('SELECT * FROM games WHERE id=?', [$gid]); $dbi = $this->c->dbInfo($gid); if (!$g || !$dbi || $g['app_type'] !== 'php') throw new ApiException('Aplikasi PHP tidak ditemukan', 404);
        if (!preg_match('/^[a-z-]{3,12}$/', $why)) $why = 'manual'; $name = gmdate('Ymd-His') . "-$why.zip"; $path = $this->backupDir($g['slug']) . '/' . $name;
        $z = new \ZipArchive; if ($z->open($path, \ZipArchive::CREATE) !== true) throw new \RuntimeException('zip backup gagal'); $dir = realpath($this->dir($g['slug'])); $n = 0;
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $f) {
            if (!$f->isFile() || $f->isLink()) continue; $rel = str_replace('\\', '/', substr($f->getPathname(), strlen($dir) + 1)); $b = basename($rel);
            if ($b === '.htaccess' && str_contains($rel, '/') && ($k = $this->htKind((string)file_get_contents($f->getPathname()))) !== null && hash_equals($this->htTemplate($k), (string)file_get_contents($f->getPathname()))) { $z->addFile($f->getPathname(), $rel); continue; }
            if ($b[0] === '.' || in_array(strtolower($f->getExtension()), self::BAD_EXT, true) || $f->getSize() > 20971520) continue; $z->addFile($f->getPathname(), $rel); $n++;
        }
        $z->addFromString('__database.sql', $this->dump($dbi)); $z->close();
        $all = glob($this->backupDir($g['slug']) . '/*.zip') ?: []; rsort($all); foreach (array_slice($all, 5) as $old) @unlink($old);
        $this->c->audit($gid, null, 'app.backup', "$name ($why, $n file)"); return $name;
    }
    public function backups(string $slug): array {
        $o = []; $all = glob($this->backupDir($slug) . '/*.zip') ?: []; rsort($all);
        foreach ($all as $f) $o[] = ['file' => basename($f), 'size' => filesize($f), 'at' => gmdate('Y-m-d H:i:s', filemtime($f)), 'why' => preg_replace('/^\d{8}-\d{6}-|\.zip$/', '', basename($f))];
        return $o;
    }
    public function backupPath(string $slug, string $file): string {
        if (!preg_match('/^\d{8}-\d{6}-[a-z-]{3,12}\.zip$/', $file) || !is_file($p = $this->backupDir($slug) . '/' . $file)) throw new ApiException('File backup tidak ditemukan', 404); return $p;
    }
    /** Pulihkan kode + database dari backup. Backup 'sebelum-pulih' dibuat otomatis agar bisa dibatalkan. */
    public function restore(int $gid, string $file): void {
        $g = $this->c->one('SELECT * FROM games WHERE id=?', [$gid]); $dbi = $this->c->dbInfo($gid); $zip = $this->backupPath($g['slug'], $file);
        $info = $this->inspect($zip); $stage = $this->root() . '/_stage/' . $g['slug']; $this->extract($zip, $info, $stage);
        try { $this->scan($stage); $sql = "$stage/__database.sql"; if (!is_file($sql)) throw new ApiException('Backup tidak berisi database', 422); $dump = (string)file_get_contents($sql); @unlink($sql); }
        catch (\Throwable $e) { $this->rm($stage); throw $e; }
        $this->backup($gid, 'pre-restore'); $dir = $this->dir($g['slug']); $old = $this->root() . '/_stage/old_' . $g['slug']; $this->rm($old);
        if (is_dir($dir) && !rename($dir, $old)) { $this->rm($stage); throw new \RuntimeException('rename lama gagal'); } if (!rename($stage, $dir)) { if (is_dir($old)) rename($old, $dir); throw new \RuntimeException('rename baru gagal'); }
        $this->writeRuntime($g['slug'], $dbi); $this->rm($old); if (!$this->shared()) $this->importSql($dbi, $dump); $this->c->audit($gid, (int)$g['owner_id'], 'app.restore', $file);
    }
    public function dirSize(string $d): int { $s = 0; if (is_dir($d)) foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($d, \FilesystemIterator::SKIP_DOTS)) as $f) if ($f->isFile()) $s += $f->getSize(); return $s; }
    private function rm(string $p): void {
        if (is_link($p) || is_file($p)) { @chmod($p, 0666); @unlink($p); return; } if (!is_dir($p)) return;
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($p, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST) as $f) { if ($f->isDir() && !$f->isLink()) @rmdir($f->getPathname()); else { @chmod($f->getPathname(), 0666); @unlink($f->getPathname()); } } @rmdir($p);
    }
}
