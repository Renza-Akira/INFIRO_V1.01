<?php

declare(strict_types=1);
require __DIR__ . '/../app/bootstrap.php';

use App\Core\{Database, ApiException};
use App\Repositories\{CloudRepository, ProjectRepository, AchievementRepository, LeaderboardRepository, GameRepository, EventRepository, FileRepository, DeviceRepository, UserRepository, NoteRepository, NotificationRepository};
use App\Services\{AuthService, FileService, GameSaveService, AchievementService, ProjectService, StoreService, AppEngineService, DevCenterService};
use App\Games\{PixelQuestValidator, SpaceDefenderValidator, DungeonExplorerValidator, PuzzleBlocksValidator};

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
ini_set('display_errors', '0');
ini_set('log_errors', '1'); // peringatan PHP ke log saja; jangan merusak respons JSON (XAMPP biasanya display_errors=On)
function avatarOut(string $f): never
{
    header('Content-Type: image/jpeg');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=86400');
    readfile($f);
    exit;
}
function out(array $d, int $c = 200): never
{
    http_response_code($c);
    echo json_encode($d, JSON_UNESCAPED_UNICODE);
    exit;
}
/** Ubah string waktu dari klien menjadi 'Y-m-d H:i:s' UTC. */
function utc(string $v): string
{
    if (trim($v) === '') throw new ApiException('Waktu wajib diisi', 422);
    try {
        $d = new DateTimeImmutable($v);
    } catch (Throwable $e) {
        throw new ApiException('Format waktu tidak valid', 422);
    }
    return $d->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
}
try {
    $db = Database::pdo();
    $users = new UserRepository($db);
    $notif = new NotificationRepository($db);
    $auth = new AuthService($users, $notif);
    $m = $_SERVER['REQUEST_METHOD'];
    $s = explode('/', trim($_SERVER['PATH_INFO'] ?? '', '/'));
    $in = json_decode(file_get_contents('php://input') ?: '[]', true) ?: [];
    if ($m !== 'GET' && !hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) throw new ApiException('Token CSRF tidak valid', 403);
    $ip = $_SERVER['REMOTE_ADDR'] ?? '';
    $ua = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 200);
    $r = "$m $s[0]" . (isset($s[1]) ? "/$s[1]" : '');
    // Kunci layar per perangkat: cookie acak 'gt_dev' (hanya hash-nya yang disimpan di DB), jadi tiap pengunjung punya PIN sendiri.
    $dev = new DeviceRepository($db);
    $tok = (string)($_COOKIE['gt_dev'] ?? '');
    $hasTok = (bool)preg_match('/^[a-f0-9]{64}$/', $tok);
    if ($s[0] === 'device' && !$hasTok) {
        $tok = bin2hex(random_bytes(32));
        $hasTok = true;
        setcookie('gt_dev', $tok, ['expires' => time() + 5 * 365 * 86400, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
    }
    $dkey = $hasTok ? hash('sha256', $tok) : '';
    // Tablet terbuka hanya jika PIN akun yang SAMA dengan akun yang sedang login sudah diverifikasi di perangkat ini.
    $unl = $dkey !== '' && hash_equals((string)($_SESSION['unlocked'] ?? ''), $dkey) && !empty($_SESSION['uid']) && (int)($_SESSION['unlocked_uid'] ?? 0) === (int)$_SESSION['uid'];
    $pinRule = function (array $in, string $k1, string $k2): string {
        $p = (string)($in[$k1] ?? '');
        if (!preg_match('/^\d{4,6}$/', $p)) throw new ApiException('PIN harus 4-6 angka', 422);
        if ($p !== (string)($in[$k2] ?? '')) throw new ApiException('Konfirmasi PIN tidak sama', 422);
        return $p;
    };
    $unlockAs = function (int $uid) use ($dkey): void {
        session_regenerate_id(true);
        $_SESSION['unlocked'] = $dkey;
        $_SESSION['uid'] = $uid;
        $_SESSION['unlocked_uid'] = $uid;
        unset($_SESSION['reset']);
    };
    $relock = function (): void {
        $_SESSION['unlocked'] = '';
        unset($_SESSION['unlocked_uid'], $_SESSION['reset']);
    };
    // PIN milik akun. PIN lama per-perangkat (versi sebelumnya) otomatis dipindah menjadi PIN akun saat pertama dipakai.
    $accPin = function (int $uid) use ($users, $dev, $dkey): ?array {
        $pi = $users->pinInfo($uid);
        if (!$pi) return null;
        if (!$pi['pin_hash'] && $dkey !== '') {
            $lg = $dev->profile($dkey, $uid);
            if ($lg && str_starts_with((string)$lg['pin_hash'], '$')) {
                $users->setPin($uid, $lg['pin_hash']);
                $pi = $users->pinInfo($uid);
            }
        }
        return $pi;
    };
    $canUse = fn(int $tu, int $u0) => $tu > 0 && (($tu === $u0 && $users->find($tu)) || (($pf = $dev->profile($dkey, $tu)) && (int)$pf['hidden'] === 0)); // akun yang login dg password di sesi ini, atau yang diingat perangkat ini
    $wait = function (?array $p): void {
        if ($p && (int)$p['wait'] > 0) throw new ApiException('Terlalu banyak percobaan. Tunggu ' . $p['wait'] . ' detik', 429);
    };
    if ($s[0] === 'device') {
        $sub = $s[1] ?? '';
        $act = $s[2] ?? '';
        $u0 = (int)($_SESSION['uid'] ?? 0);
        if ($m === 'GET' && $sub === 'avatar') { // foto profil untuk kartu pengguna di layar kunci (hanya profil milik perangkat ini)
            $tu = (int)($s[2] ?? 0);
            $af = __DIR__ . '/../storage/avatars/' . $tu . '.jpg';
            if ($dkey === '' || !$dev->profile($dkey, $tu) || !is_file($af)) throw new ApiException('Tidak ada foto', 404);
            avatarOut($af);
        }
        if ($m === 'GET') {
            $su = ($u0 && $dkey !== '' && $users->find($u0)) ? $u0 : 0;
            $sr = $su ? $users->find($su) : null;
            $pi = $su ? $accPin($su) : null;
            out(['profiles' => $dkey !== '' ? $dev->profiles($dkey) : [], 'unlocked' => $unl, 'session_user' => $su, 'session_name' => $sr['display_name'] ?? '', 'session_username' => $sr['username'] ?? '', 'pin_state' => $su ? (($pi && $pi['pin_hash']) ? 'set' : 'none') : '', 'wait' => (int)($pi['wait'] ?? 0), 'csrf' => $_SESSION['csrf']]);
        }
        if ($dkey === '') throw new ApiException('Perangkat tidak dikenali', 400);
        if ($m === 'POST' && $sub === 'pin' && $act === 'create') { // PIN pertama untuk akun (hanya sesudah login dengan password)
            if (!$u0 || !$users->find($u0)) throw new ApiException('Silakan login terlebih dahulu', 401);
            $pi = $accPin($u0);
            if ($pi && $pi['pin_hash']) throw new ApiException('Akun ini sudah punya PIN. Masukkan PIN Anda.', 409);
            $users->setPin($u0, password_hash($pinRule($in, 'pin', 'pin2'), PASSWORD_DEFAULT));
            $dev->remember($dkey, $u0);
            $notif->add($u0, 'account', 'PIN tablet dibuat', 'PIN ini berlaku untuk akun Anda di semua perangkat.');
            $unlockAs($u0);
            out(['ok' => true], 201);
        }
        if ($m === 'POST' && $sub === 'unlock') { // PIN akun -> masuk ke tablet milik akun tsb
            $tu = (int)($in['user_id'] ?? 0);
            if (!$canUse($tu, $u0)) throw new ApiException('Pengguna tidak ditemukan di perangkat ini. Login dengan password dulu.', 404);
            $pi = $accPin($tu);
            if (!$pi || !$pi['pin_hash']) throw new ApiException('Akun ini belum punya PIN. Login dengan password untuk membuatnya.', 409);
            if ((int)$pi['wait'] > 0) throw new ApiException('Terlalu banyak PIN salah. Tunggu ' . $pi['wait'] . ' detik', 429);
            if (!password_verify((string)($in['pin'] ?? ''), $pi['pin_hash'])) {
                $users->pinFail($tu);
                throw new ApiException('PIN salah', 403);
            }
            $users->pinOk($tu);
            $dev->remember($dkey, $tu);
            $unlockAs($tu);
            out(['ok' => true]);
        }
        if ($m === 'POST' && $sub === 'pin' && $act === 'change') { // Settings: ganti PIN akun yang sedang masuk
            if (!$unl || !$u0) throw new ApiException('Tablet terkunci', 423);
            $pi = $accPin($u0);
            if (!$pi || !$pi['pin_hash']) throw new ApiException('PIN untuk akun ini belum dibuat', 404);
            if ((int)$pi['wait'] > 0) throw new ApiException('Terlalu banyak PIN salah. Tunggu ' . $pi['wait'] . ' detik', 429);
            if (!password_verify((string)($in['current'] ?? ''), $pi['pin_hash'])) {
                $users->pinFail($u0);
                throw new ApiException('PIN saat ini salah', 403);
            }
            $p = $pinRule($in, 'pin', 'pin2');
            if (password_verify($p, $pi['pin_hash'])) throw new ApiException('PIN baru harus berbeda dari PIN saat ini', 422);
            $users->setPin($u0, password_hash($p, PASSWORD_DEFAULT));
            $notif->add($u0, 'account', 'PIN tablet diubah', 'PIN kunci layar akun Anda baru saja diubah.');
            out(['ok' => true]);
        }
        if ($m === 'POST' && $sub === 'pin' && $act === 'forgot') { // Lupa PIN: wajib buktikan pemilik akun dengan password akun
            $tu = (int)($in['user_id'] ?? 0);
            if (!$canUse($tu, $u0)) throw new ApiException('Pengguna tidak ditemukan di perangkat ini', 404);
            $auth->verifyPassword($tu, (string)($in['password'] ?? ''), $ip, $ua);
            $_SESSION['reset'] = ['u' => $tu, 't' => time()];
            out(['ok' => true]);
        }
        if ($m === 'POST' && $sub === 'pin' && $act === 'reset') { // buat PIN baru setelah verifikasi password (berlaku 5 menit)
            $rs = $_SESSION['reset'] ?? null;
            if (!$rs || time() - (int)$rs['t'] > 300) throw new ApiException('Verifikasi password diperlukan lagi', 403);
            $tu = (int)$rs['u'];
            $users->setPin($tu, password_hash($pinRule($in, 'pin', 'pin2'), PASSWORD_DEFAULT));
            $dev->remember($dkey, $tu);
            $notif->add($tu, 'account', 'PIN tablet direset', 'PIN kunci layar akun Anda dibuat ulang lewat "Lupa PIN".');
            $unlockAs($tu);
            out(['ok' => true]);
        }
        if ($m === 'POST' && $sub === 'profile' && $act === 'hide') { // bersihkan layar PIN: sembunyikan kartu akun (akun asli tetap ada; login ulang memunculkannya lagi)
            $tu = (int)($in['user_id'] ?? 0);
            if ($unl && $u0 === $tu) throw new ApiException('Akun ini sedang dipakai', 409);
            if (!$dev->hide($dkey, $tu)) throw new ApiException('Pengguna tidak ditemukan di tablet ini', 404);
            out(['ok' => true, 'profiles' => $dev->profiles($dkey)]);
        }
        if ($m === 'POST' && $sub === 'lock') {
            $relock();
            out(['ok' => true]);
        }
        throw new ApiException('Endpoint tidak ditemukan', 404);
    }
    // Daftar/login/logout boleh dari landing page; PIN tetap wajib untuk membuka tablet.
    if ($r === 'POST auth/register') out(['user' => $auth->register($in)], 201);
    if ($r === 'POST auth/login') {
        $lu = $auth->login((string)($in['login'] ?? ''), (string)($in['password'] ?? ''), $ip, $ua);
        $relock(); // login password -> tetap WAJIB PIN untuk membuka tablet
        out(['user' => $lu, 'csrf' => $_SESSION['csrf']]);
    }
    if ($r === 'POST auth/quick') {
        $lu = $auth->quick($in, $dkey, $ip, $ua);
        $relock();
        out(['user' => $lu, 'csrf' => $_SESSION['csrf']]);
    }
    if ($r === 'GET reviews') {
        $sum = $db->query('SELECT COUNT(*) total, COALESCE(ROUND(AVG(rating),1),0) average FROM site_reviews')->fetch();
        $list = $db->query('SELECT name,rating,comment,created_at FROM site_reviews ORDER BY id DESC LIMIT 30')->fetchAll();
        out(['summary' => $sum, 'reviews' => $list, 'csrf' => $_SESSION['csrf']]);
    }
    if ($r === 'POST reviews') {
        $st = (int)($in['rating'] ?? 0);
        $n = safe_text((string)($in['name'] ?? ''), 50, 'Nama');
        if ($st < 1 || $st > 5) throw new ApiException('Pilih bintang 1 sampai 5', 422);
        $c = safe_text((string)($in['comment'] ?? ''), 500, 'Komentar');
        $h = hash('sha256', $ip);
        $q = $db->prepare('SELECT COUNT(*) FROM site_reviews WHERE ip_hash=? AND created_at > NOW() - INTERVAL 10 MINUTE');
        $q->execute([$h]);
        if ($q->fetchColumn() >= 3) throw new ApiException('Terlalu sering. Coba lagi beberapa menit.', 429);
        $db->prepare('INSERT INTO site_reviews(name,rating,comment,ip_hash) VALUES(?,?,?,?)')->execute([$n, $st, $c, $h]);
        out(['ok' => true], 201);
    }
    if ($r === 'POST auth/logout') {
        unset($_SESSION['uid']);
        $relock();
        session_regenerate_id(true);
        out(['ok' => true]);
    }
    if ($r === 'GET auth/status') { // status login untuk landing page: tidak butuh tablet terbuka (auth/me butuh)
        $su = (int)($_SESSION['uid'] ?? 0);
        $su = $su ? $users->find($su) : null;
        out(['logged_in' => (bool)$su, 'user' => $su ? $auth->publicUser($su) : null, 'unlocked' => $unl, 'csrf' => $_SESSION['csrf']]);
    }
    if (!$unl) throw new ApiException('Tablet terkunci', 423);
    $uid = $_SESSION['uid'] ?? null;
    if ($r === 'GET auth/me') out(['user' => $uid ? $auth->publicUser($users->find($uid)) : null, 'csrf' => $_SESSION['csrf'], 'settings' => $uid ? $users->settings($uid) : null]);
    if (!$uid) throw new ApiException('Silakan login terlebih dahulu', 401);

    if ($s[0] === 'settings') {
        if ($m === 'GET') out(['settings' => $users->settings($uid)]);
        $rules = ['theme' => ['dark', 'light'], 'wallpaper' => ['dusk', 'aurora', 'nebula', 'sunset', 'ocean', 'forest', 'midnight', 'crimson', 'mint', 'galaxy'], 'icon_size' => ['small', 'medium', 'large'], 'language' => ['id', 'en', 'ar', 'ja', 'zh'], 'cal_theme' => ['ocean', 'sunset', 'forest', 'rose', 'mono', 'neon']];
        $cur = $users->settings($uid);
        foreach ($in as $k => $v) {
            if (isset($rules[$k]) && in_array($v, $rules[$k], true)) $cur[$k] = $v;
            elseif (in_array($k, ['sound_enabled', 'animation_enabled'], true) && in_array($v, [0, 1, true, false], true)) $cur[$k] = (int)$v;
            elseif ($k === 'wallpaper' && is_string($v) && preg_match('/^file:(\d+)$/', $v, $mm) && ($ff = (new FileRepository($db))->get($uid, (int)$mm[1])) && $ff['category'] === 'photo') $cur[$k] = $v;
            elseif ($k === 'clock_offset' && ($v === null || (is_int($v) && abs($v) <= 31622400))) $cur[$k] = $v;
            elseif ($k === 'dpi' && is_int($v) && $v >= 160 && $v <= 640 && $v % 20 === 0) $cur[$k] = $v;
            else throw new ApiException("Nilai $k tidak valid", 422);
        }
        $users->saveSettings($uid, $cur);
        out(['settings' => $users->settings($uid)]);
    }
    if ($s[0] === 'notes') {
        $notes = new NoteRepository($db);
        $id = (int)($s[1] ?? 0);
        if ($m === 'GET') out(['notes' => $notes->list($uid, substr((string)($_GET['q'] ?? ''), 0, 100))]);
        $t = trim((string)($in['title'] ?? ''));
        $c = (string)($in['content'] ?? '');
        if (mb_strlen($t) > 150 || strlen($c) > 65000) throw new ApiException('Catatan terlalu panjang', 422);
        if ($m === 'POST') out(['note' => $notes->create($uid, $t, $c)], 201);
        if ($m === 'PATCH' && $notes->update($uid, $id, $t, $c)) out(['ok' => true]);
        if ($m === 'DELETE' && $notes->delete($uid, $id)) out(['ok' => true]);
        throw new ApiException('Catatan tidak ditemukan', 404);
    }
    $gr = new GameRepository($db);
    if ($s[0] === 'saves' && $m === 'GET') out(['saves' => $gr->listSaves($uid)]);
    if ($s[0] === 'profile') {
        if (($s[1] ?? '') === 'avatar') { // foto profil: hanya JPEG (dikecilkan di klien), divalidasi ulang di server
            $af = __DIR__ . '/../storage/avatars/' . $uid . '.jpg';
            if ($m === 'GET') {
                if (!is_file($af)) throw new ApiException('Tidak ada foto', 404);
                avatarOut($af);
            }
            if ($m === 'POST') {
                if (!preg_match('#^data:image/jpeg;base64,([A-Za-z0-9+/=]+)$#', (string)($in['image'] ?? ''), $mm)) throw new ApiException('Format foto harus JPEG', 422);
                $bin = base64_decode($mm[1], true);
                if ($bin === false || strlen($bin) > 300000) throw new ApiException('Foto terlalu besar (maks 300 KB)', 422);
                $ii = @getimagesizefromstring($bin);
                if (!$ii || $ii[2] !== IMAGETYPE_JPEG || $ii[0] < 32 || $ii[0] > 1024 || $ii[1] < 32 || $ii[1] > 1024) throw new ApiException('Foto tidak valid', 422);
                @mkdir(dirname($af), 0775, true);
                file_put_contents($af, $bin, LOCK_EX);
                $v = time();
                $db->prepare('UPDATE users SET avatar_ver=? WHERE id=?')->execute([$v, $uid]);
                out(['ok' => true, 'avatar_ver' => $v], 201);
            }
            if ($m === 'DELETE') {
                @unlink($af);
                $db->prepare('UPDATE users SET avatar_ver=0 WHERE id=?')->execute([$uid]);
                out(['ok' => true]);
            }
        }
        if ($m === 'GET') out(['profile' => $users->stats($uid) + ['user' => $auth->publicUser($users->find($uid)), 'logins' => $users->recentLogins($uid)]]);
        if ($m === 'PATCH') out(['user' => $auth->updateProfile($uid, $in)]);
        if ($m === 'POST' && ($s[1] ?? '') === 'password') {
            $auth->changePassword($uid, $in);
            out(['ok' => true]);
        }
        throw new ApiException('Endpoint tidak ditemukan', 404);
    }
    if ($s[0] === 'projects') {
        $ps = new ProjectService(new ProjectRepository($db));
        $id = (int)($s[1] ?? 0);
        $sub = $s[2] ?? '';
        if (!$id) {
            if ($m === 'GET') out(['projects' => $ps->list($uid)]);
            if ($m === 'POST') out(['project' => $ps->create($uid, $in)], 201);
        } elseif ($sub === '') {
            if ($m === 'PATCH') {
                $ps->update($uid, $id, $in);
                out(['ok' => true]);
            }
            if ($m === 'DELETE') {
                $ps->delete($uid, $id);
                out(['ok' => true]);
            }
        } elseif ($sub === 'versions') {
            if ($m === 'GET') out($ps->detail($uid, $id));
            if ($m === 'POST') out(['ok' => $ps->addVersion($uid, $id, $in)], 201);
            if ($m === 'DELETE') {
                $ps->deleteVersion($uid, $id, (int)($s[3] ?? 0));
                out(['ok' => true]);
            }
        }
        throw new ApiException('Endpoint tidak ditemukan', 404);
    }
    if ($s[0] === 'achievements' && $m === 'GET') {
        $l = (new AchievementRepository($db))->listFor($uid);
        out(['achievements' => $l, 'points' => array_sum(array_map(fn($a) => $a['unlocked_at'] ? (int)$a['points'] : 0, $l))]);
    }
    if ($s[0] === 'leaderboard' && $m === 'GET') {
        $slug = $_GET['game'] ?? null;
        if ($slug !== null && !preg_match('/^[a-z0-9-]{1,40}$/', (string)$slug)) throw new ApiException('Game tidak valid', 422);
        out((new LeaderboardRepository($db))->page($slug, max(1, min(1000, (int)($_GET['page'] ?? 1))), $uid));
    }
    $store = new StoreService($gr);
    $cl = new CloudRepository($db);
    $eng = new AppEngineService($cl, $notif);
    $dc = new DevCenterService($cl, $eng);
    $me0 = $users->find($uid) ?: [];
    $cc0 = is_file(__DIR__ . '/../config/cloud.php') ? (array)require __DIR__ . '/../config/cloud.php' : [];
    if (($me0['role'] ?? '') !== 'admin' && in_array(strtolower((string)($me0['username'] ?? '')), array_map('strtolower', (array)($cc0['admin_usernames'] ?? [])), true)) {
        $db->prepare("UPDATE users SET role='admin' WHERE id=?")->execute([$uid]);
        $me0['role'] = 'admin';
    }
    $adm = (($me0['role'] ?? '') === 'admin');
    if ($s[0] === 'store') { // INFIRO Play Store: katalog, upload (HTML/PHP), update, ulasan, peluncuran, Developer Center
        if ($m === 'GET' && !isset($s[1])) out(['games' => $cl->catalog($uid, $adm), 'admin' => $adm]);
        if ($m === 'POST' && ($s[1] ?? '') === 'upload') {
            $type = (string)($_POST['app_type'] ?? 'html');
            if (!in_array($type, ['html', 'php'], true)) throw new ApiException('Jenis aplikasi tidak valid', 422);
            if ($type === 'php') out(['slug' => $eng->createPhp($uid, $_POST, $_FILES)], 201);
            $eng->preflight(false);
            $ver = $eng->ver(trim((string)($_POST['version'] ?? '1.0')));
            $sl = $store->upload($uid, $_POST, $_FILES);
            $eng->registerHtml($uid, $sl, $ver);
            out(['slug' => $sl], 201);
        }
        $slug = (string)($s[1] ?? '');
        $act = $s[2] ?? '';
        $sub = $s[3] ?? '';
        $g = $cl->game($slug);
        if ($g && $g['status'] !== 'disabled') {
            $ok = $g['approval'] === 'approved';
            $own = (int)$g['owner_id'] === $uid;
            if (in_array($act, ['install', 'sync', 'launch', 'reviews'], true) && $m !== 'GET' && $m !== 'DELETE' && !$ok) throw new ApiException('Aplikasi belum disetujui admin', 403);
            if ($act === 'sync' && $m === 'POST') {
                if ($cl->installedVersion($uid, (int)$g['id']) === null) throw new ApiException('Aplikasi belum terpasang', 409);
                $cl->syncInstall($uid, (int)$g['id']);
                out(['ok' => true, 'version' => $g['version']]);
            }
            if ($act === 'release' && $m === 'POST') out($eng->update($uid, $slug, $_POST, $_FILES), 201);
            if ($act === 'review' && $m === 'POST') {
                if (!$adm) throw new ApiException('Hanya admin', 403);
                $w = $eng->review($uid, $slug, (string)($in['decision'] ?? ''));
                out(['ok' => true, 'warning' => $w]);
            }
            if ($act === 'reviews') {
                if ($m === 'GET') out(['summary' => $cl->reviewSummary((int)$g['id']), 'reviews' => $cl->reviews((int)$g['id'], $uid)]);
                if ($m === 'DELETE') {
                    $cl->deleteReview((int)$g['id'], $uid);
                    out(['ok' => true]);
                }
                if ($m === 'POST') {
                    $rt = (int)($in['rating'] ?? 0);
                    $cm = trim((string)($in['comment'] ?? ''));
                    if ($rt < 1 || $rt > 5) throw new ApiException('Rating 1-5', 422);
                    if (mb_strlen($cm) > 500) throw new ApiException('Komentar maksimal 500 karakter', 422);
                    if ($own) throw new ApiException('Pengembang tidak dapat menilai aplikasinya sendiri', 403);
                    if ($cl->installedVersion($uid, (int)$g['id']) === null) throw new ApiException('Pasang aplikasi dulu untuk memberi ulasan', 403);
                    $cl->saveReview((int)$g['id'], $uid, $rt, $cm);
                    out(['summary' => $cl->reviewSummary((int)$g['id'])], 201);
                }
            }
            if ($g['app_type'] === 'php') {
                if ($act === 'launch' && $m === 'POST') {
                    if (!$eng->verifyRuntime($g)) throw new ApiException('Aplikasi dibekukan karena melanggar aturan keamanan. Hubungi admin.', 403);
                    $iv = $cl->installedVersion($uid, (int)$g['id']);
                    if ($iv === null) throw new ApiException('Pasang aplikasi dari Play Store dulu', 403);
                    if ($iv < (int)$g['version_code']) throw new ApiException('Mohon update ' . $g['name'] . ' terlebih dahulu. Versi Anda telah usang.', 409);
                    out(['url' => 'apps/' . $g['slug'] . '/', 'compat' => (bool)$eng->cfg('app_compat'), 'sid' => $cl->startSession((int)$g['id'], $uid), 'name' => $g['name']]);
                }
                if ($act === 'ping' && $m === 'POST') {
                    $eng->verifyRuntime($g);
                    $cl->ping((int)($in['sid'] ?? 0), $uid, (int)$g['id']);
                    out(['ok' => true]);
                }
                if ($act === 'dev') { // Admin DB: hanya pemilik + login khusus; selain itu 404/401
                    if ($m === 'POST' && $sub === 'login') {
                        $dc->login($uid, $g, (string)($in['username'] ?? ''), (string)($in['password'] ?? ''));
                        out(['ok' => true]);
                    }
                    if ($m === 'POST' && $sub === 'logout') {
                        $dc->logout((int)$g['id']);
                        out(['ok' => true]);
                    }
                    if ($m === 'GET' && $sub === 'status') {
                        $dc->owned($uid, $g);
                        out(['auth' => $dc->authed((int)$g['id'])]);
                    }
                    if ($m === 'GET' && $sub === 'overview') out($dc->overview($uid, $g));
                    if ($m === 'GET' && $sub === 'tables') out($dc->tables($uid, $g));
                    if ($m === 'GET' && $sub === 'rows') out($dc->rows($uid, $g, (string)($_GET['table'] ?? ''), (int)($_GET['page'] ?? 1)));
                    if ($m === 'GET' && $sub === 'check') out($dc->check($uid, $g));
                    if ($m === 'GET' && $sub === 'backups') out($dc->backups($uid, $g));
                    if ($m === 'POST' && $sub === 'backup') out($dc->backupNow($uid, $g), 201);
                    if ($m === 'POST' && $sub === 'restore') {
                        $dc->restore($uid, $g, (string)($in['file'] ?? ''));
                        out(['ok' => true]);
                    }
                    if ($m === 'GET' && $sub === 'download') {
                        $f = $dc->downloadPath($uid, $g, (string)($_GET['file'] ?? ''));
                        session_write_close();
                        header('Content-Type: application/zip');
                        header('Content-Disposition: attachment; filename="' . basename($f) . '"');
                        header('Content-Length: ' . filesize($f));
                        header('X-Content-Type-Options: nosniff');
                        readfile($f);
                        exit;
                    }
                    if ($m === 'POST' && $sub === 'sql') out($dc->sql($uid, $g, (string)($in['sql'] ?? '')));
                }
                if ($act === '' && $m === 'DELETE') {
                    $eng->destroy($dc->verifyForDelete($uid, $g, (string)($in['password'] ?? '')));
                    out(['ok' => true]);
                }
            }
        }
        if ($act === 'install' && $m === 'POST') {
            $store->install($uid, $slug);
            out(['ok' => true]);
        }
        if ($act === 'install' && $m === 'DELETE') {
            $store->uninstall($uid, $slug);
            out(['ok' => true]);
        }
        if ($act === '' && $m === 'DELETE') {
            $store->remove($uid, $slug);
            out(['ok' => true]);
        }
        throw new ApiException('Endpoint tidak ditemukan', 404);
    }
    if ($s[0] === 'ugames') { // game unggahan: disajikan terisolasi (CSP + sandbox, tanpa akses ke sesi/API)
        $g = $gr->bySlug((string)($s[1] ?? ''));
        if (!$g || $g['kind'] !== 'upload' || (!$g['file_name'] && $g['app_type'] !== 'php') || $g['status'] === 'disabled') throw new ApiException('Game tidak ditemukan', 404);
        $what = $s[2] ?? '';
        if ($m === 'POST' && $what === 'storage') {
            if (!$store->installed($uid, $g)) throw new ApiException('Game belum diunduh dari Play Store', 403);
            $store->saveStorage($uid, $g, $in['items'] ?? null);
            out(['ok' => true]);
        }
        if ($m === 'POST' && $what === 'store') {
            if (!$store->installed($uid, $g)) throw new ApiException('Game belum diunduh dari Play Store', 403);
            out($store->kv($uid, $g, $in));
        }
        if ($m !== 'GET') throw new ApiException('Metode tidak didukung', 405);
        if ($what === 'cover' && $g['cover_name'] && is_file($store->path($g, true))) {
            $p = $store->path($g, true);
            session_write_close();
            header('Content-Type: ' . StoreService::COVER[strtolower(pathinfo($p, PATHINFO_EXTENSION))]);
            header('X-Content-Type-Options: nosniff');
            header('Content-Length: ' . filesize($p));
            readfile($p);
            exit;
        }
        if ($what === 'play' && is_file($store->path($g))) {
            if (!$store->installed($uid, $g)) throw new ApiException('Game belum diunduh dari Play Store', 403);
            $iv = $cl->installedVersion($uid, (int)$g['id']);
            if ($iv !== null && $iv < (int)$g['version_code']) { // versi terpasang usang -> tampilkan peringatan merah
                $nm = htmlspecialchars($g['name'], ENT_QUOTES);
                $sg = htmlspecialchars($g['slug'], ENT_QUOTES);
                session_write_close();
                header('Content-Type: text/html; charset=utf-8');
                header("Content-Security-Policy: sandbox allow-scripts; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'");
                echo "<!doctype html><meta charset=utf-8><body style=\"margin:0;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#1b0f14;color:#fff;font-family:system-ui,sans-serif;text-align:center\"><div style=\"max-width:420px;padding:24px\"><svg width=80 height=80 viewBox='0 0 24 24' fill='none' stroke='#ef4444' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0zM12 9v4M12 17h.01'/></svg><h2 style='color:#ef4444;margin:12px 0 6px'>Versi Anda telah usang</h2><p>Mohon update <b>$nm</b> terlebih dahulu.</p><button onclick=\"parent.postMessage({type:'infiro:update',slug:'$sg'},'*')\" style='margin-top:14px;padding:12px 22px;border:0;border-radius:12px;background:#ef4444;color:#fff;font-size:16px;font-weight:700'>Buka Play Store untuk Update</button></div>";
                exit;
            }
            $p = $store->path($g);
            $out = $store->render((string)file_get_contents($p), $store->storage($uid, $g));
            session_write_close();
            header('Content-Type: text/html; charset=utf-8');
            header('X-Content-Type-Options: nosniff');
            header('Referrer-Policy: no-referrer');
            header("Content-Security-Policy: sandbox allow-scripts allow-pointer-lock allow-modals allow-forms; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; img-src data: blob:; media-src data: blob:; font-src data: https://fonts.gstatic.com https://cdnjs.cloudflare.com; connect-src 'none'; form-action 'none'; frame-ancestors 'self'");
            header('Content-Length: ' . strlen($out));
            echo $out;
            exit;
        }
        throw new ApiException('Game tidak ditemukan', 404);
    }
    if ($s[0] === 'games') {
        $gs = new GameSaveService($gr, ['pixel-quest' => new PixelQuestValidator(), 'space-defender' => new SpaceDefenderValidator(), 'dungeon-explorer' => new DungeonExplorerValidator(), 'puzzle-blocks' => new PuzzleBlocksValidator()], new AchievementService(new AchievementRepository($db), $notif)); // game baru: daftarkan validator di sini
        if ($m === 'GET' && !isset($s[1])) out(['games' => $gr->listWithStats($uid)]);
        $slug = (string)($s[1] ?? '');
        $act = $s[2] ?? '';
        if ($act === 'save') {
            if ($m === 'GET') out(['save' => $gs->load($uid, $slug, (string)($_GET['slot'] ?? 'main'))]);
            if ($m === 'POST') out($gs->save($uid, $slug, (string)($in['slot'] ?? 'main'), (int)($in['save_version'] ?? 0), $in['data'] ?? null));
            if ($m === 'DELETE') {
                $gs->deleteSave($uid, $slug, (int)($s[3] ?? 0));
                out(['ok' => true]);
            }
        }
        if ($act === 'progress' && $m === 'DELETE') {
            $gs->reset($uid, $slug);
            out(['ok' => true]);
        }
        throw new ApiException('Endpoint tidak ditemukan', 404);
    }
    if ($s[0] === 'events') {
        $ev = new EventRepository($db);
        $id = (int)($s[1] ?? 0);
        if ($m === 'GET') {
            if (isset($_GET['upcoming'])) out(['events' => $ev->upcoming($uid)]);
            $a = utc((string)($_GET['from'] ?? ''));
            $b = utc((string)($_GET['to'] ?? ''));
            if ($b <= $a || strtotime($b) - strtotime($a) > 62 * 86400) throw new ApiException('Rentang waktu tidak valid', 422);
            out(['events' => $ev->range($uid, $a, $b)]);
        }
        $t = trim((string)($in['title'] ?? ''));
        $d = (string)($in['description'] ?? '');
        $st = '';
        if ($m !== 'DELETE') {
            if ($t === '' || mb_strlen($t) > 100 || mb_strlen($d) > 500) throw new ApiException('Judul wajib (maks 100) dan deskripsi maks 500 karakter', 422);
            $st = utc((string)($in['start_at'] ?? ''));
        }
        if ($m === 'POST') out(['event' => $ev->create($uid, $t, $d, $st)], 201);
        if ($m === 'PATCH' && $ev->update($uid, $id, $t, $d, $st)) out(['ok' => true]);
        if ($m === 'DELETE' && $ev->delete($uid, $id)) out(['ok' => true]);
        throw new ApiException('Agenda tidak ditemukan', 404);
    }
    if ($s[0] === 'files') {
        $fr = new FileRepository($db);
        $fs = new FileService($fr);
        $id = (int)($s[1] ?? 0);
        if ($m === 'GET' && !$id) {
            $cat = $_GET['cat'] ?? null;
            if ($cat !== null && !in_array($cat, ['file', 'photo', 'music', 'video', 'media'], true)) throw new ApiException('Kategori tidak valid', 422);
            $rows = $fr->list($uid, $cat);
            foreach ($rows as &$row) {
                $row['missing'] = is_file($fs->path($uid, (string)$row['stored_name'])) ? 0 : 1;
                unset($row['stored_name']);
            }
            unset($row);
            out(['files' => $rows, 'usage' => $fr->usage($uid), 'quota' => FileService::QUOTA]);
        }
        if ($m === 'POST') out(['file' => $fs->upload($uid, $_FILES['file'] ?? null)], 201);
        $f = $id ? $fr->get($uid, $id) : null;
        $p = $f ? $fs->path($uid, $f['stored_name']) : '';
        if ($m === 'DELETE' && $f) {
            $fs->delete($uid, $f);
            out(['ok' => true]);
        } // hapus catatan walau file fisik sudah hilang (yatim)
        if ($m === 'DELETE') out(['ok' => true]); // sudah terhapus: anggap berhasil (idempoten)
        if (!$f || !is_file($p)) throw new ApiException('File tidak ditemukan', 404);
        if ($m === 'GET') { // stream lewat PHP: folder storage tidak bisa diakses langsung
            $media = str_starts_with($f['mime_type'], 'image/') || str_starts_with($f['mime_type'], 'audio/') || str_starts_with($f['mime_type'], 'video/');
            header('Content-Type: ' . $f['mime_type']);
            session_write_close();
            header('X-Content-Type-Options: nosniff');
            header('Accept-Ranges: bytes');
            header('Content-Disposition: ' . ($media && isset($_GET['inline']) ? 'inline' : 'attachment') . '; filename="' . rawurlencode($f['original_name']) . '"');
            $size = filesize($p);
            $a = 0;
            $b = $size - 1;
            if ($media && preg_match('/^bytes=(\d*)-(\d*)$/', $_SERVER['HTTP_RANGE'] ?? '', $mm) && ($mm[1] !== '' || $mm[2] !== '')) {
                if ($mm[1] === '') $a = max(0, $size - (int)$mm[2]);
                else {
                    $a = (int)$mm[1];
                    if ($mm[2] !== '') $b = min($b, (int)$mm[2]);
                }
                if ($a > $b) {
                    http_response_code(416);
                    header("Content-Range: bytes */$size");
                    exit;
                }
                http_response_code(206);
                header("Content-Range: bytes $a-$b/$size");
            }
            header('Content-Length: ' . ($b - $a + 1));
            $h = fopen($p, 'rb');
            fseek($h, $a);
            $left = $b - $a + 1;
            while ($left > 0 && !feof($h)) {
                $c = fread($h, min(8192, $left));
                echo $c;
                $left -= strlen($c);
            }
            fclose($h);
            exit;
        }
        if ($m === 'DELETE') {
            $fs->delete($uid, $f);
            out(['ok' => true]);
        }
        throw new ApiException('Metode tidak didukung', 405);
    }
    if ($s[0] === 'notifications') {
        if ($m === 'GET') out(['notifications' => $notif->list($uid)]);
        if ($m === 'PATCH' && $notif->markRead($uid, (int)($s[1] ?? 0))) out(['ok' => true]);
        throw new ApiException('Notifikasi tidak ditemukan', 404);
    }
    throw new ApiException('Endpoint tidak ditemukan', 404);
} catch (ApiException $e) {
    out(['error' => $e->getMessage()], $e->getCode() ?: 400);
} catch (Throwable $e) {
    error_log('[gametab] ' . $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine());
    $cc = is_file(__DIR__ . '/../config/cloud.php') ? (array)require __DIR__ . '/../config/cloud.php' : [];
    out(['error' => !empty($cc['debug']) ? 'Kesalahan server: ' . mb_substr($e->getMessage(), 0, 300) . ' [' . basename($e->getFile()) . ':' . $e->getLine() . ']' : 'Terjadi kesalahan. Silakan coba lagi.'], 500);
}
