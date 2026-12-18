<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\CloudRepository;
/** INFIRO DEVELOPER CENTER: dashboard + Admin DB. Hanya pemilik aplikasi PHP yang lolos login Admin DB (username/password buatan sendiri saat upload). */
final class DevCenterService {
    const TTL = 1800;
    public function __construct(private CloudRepository $c, private AppEngineService $eng) {}
    /** Pemilik + aplikasi PHP; mengembalikan [game, dbinfo]. */
    public function owned(int $uid, ?array $g): array {
        if (!$g || $g['app_type'] !== 'php' || (int)$g['owner_id'] !== $uid) throw new ApiException('Aplikasi tidak ditemukan', 404); // 404 agar keberadaan app tidak bocor ke user lain
        $d = $this->c->dbInfo((int)$g['id']); if (!$d) throw new ApiException('Database aplikasi tidak ditemukan', 404); return [$g, $d];
    }
    public function authed(int $gid): bool { $t = $_SESSION['dev'][$gid] ?? 0; return $t && time() - $t < self::TTL; }
    private function need(int $uid, ?array $g): array { [$g, $d] = $this->owned($uid, $g); if (!$this->authed((int)$g['id'])) throw new ApiException('Login Admin DB diperlukan', 401); $_SESSION['dev'][(int)$g['id']] = time(); return [$g, $d]; }
    public function login(int $uid, ?array $g, string $user, string $pass): void {
        [$g, $d] = $this->owned($uid, $g); $gid = (int)$g['id'];
        if ($d['locked_until'] && strtotime($d['locked_until'] . ' UTC') > time()) throw new ApiException('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 429);
        if (!hash_equals($d['dev_user'], $user) || !password_verify($pass, $d['dev_pass_hash'])) {
            $f = (int)$d['fails'] + 1; $this->c->run('UPDATE app_databases SET fails=?,locked_until=IF(?>=5,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE),NULL) WHERE game_id=?', [$f >= 5 ? 0 : $f, $f, $gid]);
            $this->c->audit($gid, $uid, 'dbadmin.login_fail', ''); throw new ApiException('Username atau password Admin DB salah', 403);
        }
        $this->c->run('UPDATE app_databases SET fails=0,locked_until=NULL WHERE game_id=?', [$gid]); session_regenerate_id(true); $_SESSION['dev'][$gid] = time(); $this->c->audit($gid, $uid, 'dbadmin.login', '');
    }
    public function logout(int $gid): void { unset($_SESSION['dev'][$gid]); }
    public function overview(int $uid, ?array $g): array {
        [$g, $d] = $this->need($uid, $g); $gid = (int)$g['id']; $one = fn($sql, $a = null) => $this->c->one($sql, $a ?? [$gid]);
        $db = ['name' => $d['db_name'], 'user' => $d['db_user'], 'tables' => 0, 'size' => 0];
        if ($this->eng->shared()) { $db = ['name' => '(database bersama)', 'user' => '-', 'tables' => 0, 'size' => 0]; } else { $t = $one('SELECT COUNT(*) n,COALESCE(SUM(data_length+index_length),0) s FROM information_schema.TABLES WHERE table_schema=?', [$d['db_name']]); $db['tables'] = (int)$t['n']; $db['size'] = (int)$t['s']; }
        $dir = $this->eng->dir($g['slug']);
        return [
            'app' => ['slug' => $g['slug'], 'name' => $g['name'], 'version' => $g['version'], 'version_code' => (int)$g['version_code'], 'approval' => $g['approval'], 'url' => 'apps/' . $g['slug'] . '/', 'created_at' => $g['created_at']],
            'live' => ['active_now' => (int)$one('SELECT COUNT(DISTINCT user_id) n FROM app_sessions WHERE game_id=? AND last_seen>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 60 SECOND)')['n'],
                'today' => (int)$one('SELECT COUNT(DISTINCT user_id) n FROM app_sessions WHERE game_id=? AND started_at>=UTC_DATE()')['n'], 'opens_total' => (int)$one('SELECT COUNT(*) n FROM app_sessions WHERE game_id=?')['n'],
                'installs' => (int)$one('SELECT COUNT(*) n FROM user_game_installs WHERE game_id=?')['n'], 'outdated' => (int)$one('SELECT COUNT(*) n FROM user_game_installs WHERE game_id=? AND version_code<?', [$gid, $g['version_code']])['n']],
            'rating' => $this->c->reviewSummary($gid), 'db' => $db, 'storage' => ['used' => $this->eng->dirSize($dir), 'quota' => $this->eng->cfg('quota')],
            'sessions' => $this->c->all('SELECT u.display_name name,u.username,s.started_at,s.last_seen,(s.last_seen>DATE_SUB(UTC_TIMESTAMP(),INTERVAL 60 SECOND)) active FROM app_sessions s JOIN users u ON u.id=s.user_id WHERE s.game_id=? ORDER BY s.id DESC LIMIT 30', [$gid]),
            'versions' => $this->c->all('SELECT version,version_code,notes,status,created_at FROM app_versions WHERE game_id=? ORDER BY version_code DESC LIMIT 20', [$gid]),
            'reviews' => $this->c->reviews($gid, $uid), 'now' => gmdate('Y-m-d H:i:s'),
        ];
    }
    private function pdo(array $d): \PDO { if ($this->eng->shared()) throw new ApiException('Admin DB dinonaktifkan pada mode database bersama. Kelola tabel lewat phpMyAdmin di panel hosting.', 403); try { return $this->eng->appPdo($d); } catch (\Throwable $e) { error_log('[infiro] appPdo: ' . $e->getMessage()); throw new ApiException('Tidak dapat terhubung ke database aplikasi' . ($this->eng->cfg('debug') ? ': ' . mb_substr($e->getMessage(), 0, 160) : ''), 500); } }
    public function tables(int $uid, ?array $g): array {
        [$g, $d] = $this->need($uid, $g);
        return ['tables' => $this->pdo($d)->query('SELECT TABLE_NAME name,TABLE_ROWS approx,ROUND((DATA_LENGTH+INDEX_LENGTH)/1024) kb FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME')->fetchAll()];
    }
    public function rows(int $uid, ?array $g, string $table, int $page): array {
        [$g, $d] = $this->need($uid, $g); $p = $this->pdo($d); $names = array_column($this->tables($uid, $g)['tables'], 'name');
        if (!in_array($table, $names, true)) throw new ApiException('Tabel tidak ditemukan', 404); $q = '`' . str_replace('`', '``', $table) . '`'; $page = max(1, $page); $per = 25;
        $cols = array_column($p->query("SHOW COLUMNS FROM $q")->fetchAll(), 'Field'); $total = (int)$p->query("SELECT COUNT(*) FROM $q")->fetchColumn();
        $rows = $p->query("SELECT * FROM $q LIMIT $per OFFSET " . (($page - 1) * $per))->fetchAll();
        return ['columns' => $cols, 'rows' => array_map(fn($r) => array_map(fn($v) => $v === null ? null : mb_substr((string)$v, 0, 200), array_values($r)), $rows), 'total' => $total, 'page' => $page, 'per' => $per];
    }
    /** Konsol SQL memakai akun MySQL khusus aplikasi ini (hak hanya di database-nya), 1 statement per eksekusi. */
    public function sql(int $uid, ?array $g, string $sql): array {
        [$g, $d] = $this->need($uid, $g); $sql = trim($sql); $sql = rtrim($sql, "; \t\r\n");
        if ($sql === '' || strlen($sql) > 20000) throw new ApiException('SQL kosong atau terlalu panjang', 422);
        if (str_contains($sql, ';') || preg_match('/\b(GRANT|REVOKE|CREATE\s+USER|DROP\s+USER|SET\s+PASSWORD|LOAD_FILE|INTO\s+(OUTFILE|DUMPFILE)|LOAD\s+DATA|KILL|SHUTDOWN)\b/i', $sql)) throw new ApiException('Perintah tidak diizinkan (satu statement saja, tanpa GRANT/OUTFILE/dll)', 422);
        $p = $this->pdo($d); $read = (bool)preg_match('/^\s*(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i', $sql); if (!$read) $this->c->audit((int)$g['id'], $uid, 'dbadmin.sql', $sql);
        try {
            if ($read) { $st = $p->query($sql); $rows = $st->fetchAll(); $cols = $rows ? array_keys($rows[0]) : []; $cut = count($rows) > 200;
                return ['kind' => 'rows', 'columns' => $cols, 'rows' => array_map(fn($r) => array_map(fn($v) => $v === null ? null : mb_substr((string)$v, 0, 200), array_values($r)), array_slice($rows, 0, 200)), 'truncated' => $cut]; }
            return ['kind' => 'affected', 'affected' => (int)$p->exec($sql)];
        } catch (\PDOException $e) { throw new ApiException('SQL error: ' . mb_substr(preg_replace('/\s+/', ' ', $e->getMessage()), 0, 200), 422); }
    }
    public function backups(int $uid, ?array $g): array { [$g] = $this->need($uid, $g); return ['backups' => $this->eng->backups($g['slug'])]; }
    public function backupNow(int $uid, ?array $g): array { [$g] = $this->need($uid, $g); $n = $this->eng->backup((int)$g['id'], 'manual'); $this->c->audit((int)$g['id'], $uid, 'dbadmin.backup', $n); return ['file' => $n]; }
    public function restore(int $uid, ?array $g, string $file): void { [$g] = $this->need($uid, $g); $this->eng->restore((int)$g['id'], $file); }
    public function downloadPath(int $uid, ?array $g, string $file): string { [$g] = $this->need($uid, $g); $this->c->audit((int)$g['id'], $uid, 'dbadmin.download', $file); return $this->eng->backupPath($g['slug'], $file); }
    /** Cek koneksi: database aplikasi, respons HTTP aplikasi (menangkap Fatal/Warning), dan pengaturan koneksi yang ditulis langsung di kode. */
    public function check(int $uid, ?array $g): array {
        [$g, $d] = $this->need($uid, $g); $slug = $g['slug']; $res = ['db' => ['ok' => false], 'http' => ['status' => null, 'errors' => []], 'findings' => []];
        try { if ($this->eng->shared()) { $this->eng->appPdo($d); $res['db'] = ['ok' => true, 'tables' => 0, 'name' => '(database bersama)']; } else { $n = (int)$this->eng->appPdo($d)->query('SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()')->fetchColumn(); $res['db'] = ['ok' => true, 'tables' => $n, 'name' => $d['db_name']]; } }
        catch (\Throwable $e) { $res['db'] = ['ok' => false, 'error' => mb_substr($e->getMessage(), 0, 160)]; }
        $base = rtrim(dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/'); $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
        $url = ($https ? 'https' : 'http') . '://127.0.0.1:' . (int)($_SERVER['SERVER_PORT'] ?? 80) . $base . '/apps/' . $slug . '/';
        $ctx = stream_context_create(['http' => ['timeout' => 6, 'ignore_errors' => true, 'header' => 'Host: ' . ($_SERVER['SERVER_NAME'] ?? 'localhost') . "\r\n"], 'ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
        $body = @file_get_contents($url, false, $ctx, 0, 20000);
        if ($body === false || empty($http_response_header)) $res['http']['error'] = 'Server tidak merespons dari dalam (cek Apache).';
        else { preg_match('#HTTP/\S+\s+(\d+)#', $http_response_header[0], $m); $res['http']['status'] = (int)($m[1] ?? 0);
            if (preg_match_all('/(Fatal error|Parse error|Warning|Notice|Uncaught)[^\n]{0,200}|mysqli_sql_exception[^\n]{0,160}|Unknown database[^\n]{0,80}|Access denied[^\n]{0,120}/i', strip_tags((string)$body), $mm)) $res['http']['errors'] = array_slice(array_unique(array_map(fn($x) => trim(preg_replace('/\s+/', ' ', $x)), $mm[0])), 0, 5); }
        $log = $this->eng->root() . '/_sess/' . $slug . '/php-error.log'; $res['log'] = [];
        if (is_file($log)) { $t = (string)file_get_contents($log, false, null, max(0, filesize($log) - 6000)); $rt = realpath(__DIR__ . '/../..');
            $res['log'] = array_slice(array_values(array_filter(array_map(fn($l) => trim(str_replace([$rt, str_replace('\\', '/', $rt)], '', $l)), explode("\n", $t)))), -6); }
        $dir = $this->eng->dir($slug); $pat = '/(mysqli_connect|new\s+mysqli|mysql_connect|new\s+PDO)\s*\(|[\'"]root[\'"]|define\s*\(\s*[\'"]DB_\w+|\bconst\s+DB_\w+|dbname\s*=/i';
        foreach (new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) as $f) {
            if (count($res['findings']) >= 30) break; if (!$f->isFile() || strtolower($f->getExtension()) !== 'php' || $f->getSize() > 1048576) continue;
            foreach (file($f->getPathname(), FILE_IGNORE_NEW_LINES) ?: [] as $i => $ln) if (preg_match($pat, $ln)) {
                $t = preg_replace('/(pass\w*[\'"]?\s*(=>|=|,)\s*)[\'"][^\'"]*[\'"]/i', "$1'***'", trim($ln)); $res['findings'][] = ['file' => substr($f->getPathname(), strlen($dir) + 1), 'line' => $i + 1, 'text' => mb_substr($t, 0, 120)]; if (count($res['findings']) >= 30) break; }
        }
        $res['snippet'] = "// Pakai ini di file koneksi project Anda:\n\$pdo = new PDO('mysql:host='.INFIRO_DB_HOST.';dbname='.INFIRO_DB_NAME.';charset=utf8mb4', INFIRO_DB_USER, INFIRO_DB_PASS);\n// atau mysqli:\n\$conn = new mysqli(INFIRO_DB_HOST, INFIRO_DB_USER, INFIRO_DB_PASS, INFIRO_DB_NAME);";
        return $res;
    }
    public function verifyForDelete(int $uid, ?array $g, string $pass): array { [$g, $d] = $this->owned($uid, $g); if (!password_verify($pass, $d['dev_pass_hash'])) throw new ApiException('Password Admin DB salah', 403); return $g; }
}
