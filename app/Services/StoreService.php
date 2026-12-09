<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\GameRepository;
/** Play Store: game bawaan + game HTML unggahan pengguna (disajikan dalam sandbox). */
class StoreService {
    const GENRES = ['Adventure', 'Shooter', 'RPG', 'Puzzle', 'Arcade', 'Racing', 'Strategy', 'Lainnya'];
    const MAX_HTML = 5242880, MAX_COVER = 1048576;
    const COVER = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'webp' => 'image/webp'];
    public function __construct(private GameRepository $repo) {}
    public function dir(): string { return __DIR__ . '/../../storage/games'; }
    public function path(array $g, bool $cover = false): string { return $this->dir() . '/' . ($cover ? $g['cover_name'] : $g['file_name'] . '.html'); }
    private function game(string $slug): array { $g = $this->repo->bySlug($slug); if (!$g || $g['status'] === 'disabled') throw new ApiException('Game tidak ditemukan', 404); return $g; }
    public function upload(int $uid, array $p, array $files): string {
        $name = trim((string)($p['name'] ?? '')); $genre = (string)($p['genre'] ?? ''); $desc = trim((string)($p['description'] ?? ''));
        if ($name === '' || mb_strlen($name) > 40) throw new ApiException('Nama game 1-40 karakter', 422);
        if (!in_array($genre, self::GENRES, true)) throw new ApiException('Genre tidak valid', 422);
        if (mb_strlen($desc) > 200) throw new ApiException('Deskripsi maksimal 200 karakter', 422);
        $f = $files['game'] ?? null;
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new ApiException('File game wajib diunggah (maksimal 5 MB)', 400);
        if ($f['size'] > self::MAX_HTML) throw new ApiException('File game maksimal 5 MB', 413);
        if (!in_array(strtolower(pathinfo($f['name'], PATHINFO_EXTENSION)), ['html', 'htm'], true)) throw new ApiException('File game harus berekstensi .html', 415);
        $fi = new \finfo(FILEINFO_MIME_TYPE);
        if (!in_array($fi->file($f['tmp_name']), ['text/html', 'text/plain', 'application/xhtml+xml'], true)) throw new ApiException('Isi file bukan HTML', 415);
        $c = $files['cover'] ?? null; $cext = null;
        if ($c && ($c['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            if ($c['error'] !== UPLOAD_ERR_OK || $c['size'] > self::MAX_COVER) throw new ApiException('Gambar sampul maksimal 1 MB', 413);
            $cext = strtolower(pathinfo($c['name'], PATHINFO_EXTENSION));
            if (!isset(self::COVER[$cext]) || $fi->file($c['tmp_name']) !== self::COVER[$cext]) throw new ApiException('Sampul harus berupa PNG/JPG/WEBP yang valid', 415);
        }
        $dir = $this->dir(); if (!is_dir($dir) && !mkdir($dir, 0775, true)) throw new \RuntimeException('mkdir gagal');
        $slug = 'u-' . bin2hex(random_bytes(4)); $file = bin2hex(random_bytes(16)); $cover = $cext ? 'c' . bin2hex(random_bytes(8)) . '.' . $cext : null;
        if (!move_uploaded_file($f['tmp_name'], "$dir/$file.html")) throw new \RuntimeException('move gagal');
        if ($cover && !move_uploaded_file($c['tmp_name'], "$dir/$cover")) { @unlink("$dir/$file.html"); throw new \RuntimeException('move sampul gagal'); }
        try { $this->repo->createUpload($uid, $slug, $name, $genre, $desc, $file, $cover, (int)$f['size']); }
        catch (\Throwable $t) { @unlink("$dir/$file.html"); if ($cover) @unlink("$dir/$cover"); throw $t; }
        return $slug;
    }
    public function install(int $uid, string $slug): void { $g = $this->game($slug); if ($g['status'] !== 'active') throw new ApiException('Game belum tersedia', 404); $this->repo->install($uid, (int)$g['id']); }
    public function uninstall(int $uid, string $slug): void { $this->repo->uninstall($uid, (int)$this->game($slug)['id']); }
    public function remove(int $uid, string $slug): void {
        $g = $this->game($slug);
        if ($g['kind'] !== 'upload' || (int)$g['owner_id'] !== $uid) throw new ApiException('Hanya pengunggah yang dapat menghapus game ini', 403);
        @unlink($this->path($g)); if ($g['cover_name']) @unlink($this->path($g, true)); $this->repo->deleteGame((int)$g['id']);
    }
    /** Shim localStorage/sessionStorage: data dimuat dari DB, perubahan dikirim ke induk (postMessage) lalu disimpan server. */
    const SHIM = <<<'JS'
(function(){var d=__DATA__,la=0;function post(k,v){try{parent.postMessage({type:'infiro:ls',key:k,value:v},'*')}catch(e){}}
var has=function(o,k){return Object.prototype.hasOwnProperty.call(o,k)};
var L={getItem:function(k){k=String(k);return has(d,k)?d[k]:null},setItem:function(k,v){k=String(k);v=String(v);d[k]=v;post(k,v)},removeItem:function(k){k=String(k);delete d[k];post(k,null)},clear:function(){Object.keys(d).forEach(function(k){post(k,null)});d={}},key:function(i){var a=Object.keys(d);return i<a.length?a[i]:null}};
Object.defineProperty(L,'length',{get:function(){return Object.keys(d).length}});
var m={},S={getItem:function(k){k=String(k);return has(m,k)?m[k]:null},setItem:function(k,v){m[String(k)]=String(v)},removeItem:function(k){delete m[String(k)]},clear:function(){m={}},key:function(i){var a=Object.keys(m);return i<a.length?a[i]:null}};
Object.defineProperty(S,'length',{get:function(){return Object.keys(m).length}});
try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return L}})}catch(e){}
try{Object.defineProperty(window,'sessionStorage',{configurable:true,get:function(){return S}})}catch(e){}
var pend={},nid=0;
addEventListener('message',function(e){var m=e.data;if(m&&m.type==='infiro:st:res'&&pend[m.id]){var p=pend[m.id];delete pend[m.id];if(m.ok)p.res(m.value);else p.rej(new Error(m.error||'storage error'))}});
function call(op,key,value,shared){return new Promise(function(res,rej){var id=++nid;pend[id]={res:res,rej:rej};try{parent.postMessage({type:'infiro:st',id:id,op:op,key:key,value:value,shared:!!shared},'*')}catch(e){delete pend[id];rej(e);return}setTimeout(function(){if(pend[id]){delete pend[id];rej(new Error('storage timeout'))}},15000)})}
try{Object.defineProperty(window,'storage',{configurable:true,value:{get:function(k,s){return call('get',String(k),null,s).then(function(v){if(v===null)throw new Error('Key not found: '+k);return {key:String(k),value:v,shared:!!s}})},set:function(k,v,s){return call('set',String(k),String(v),s).then(function(){return {key:String(k),value:String(v),shared:!!s}})},delete:function(k,s){return call('delete',String(k),null,s).then(function(){return {key:String(k),deleted:true,shared:!!s}})},list:function(p,s){return call('list',p===undefined?'':String(p),null,s).then(function(ks){return {keys:ks,prefix:p,shared:!!s}})}}})}catch(e){}
['keydown','pointerdown','pointermove','touchstart'].forEach(function(n){addEventListener(n,function(){var x=Date.now();if(x-la>3000){la=x;try{parent.postMessage({type:'infiro:act'},'*')}catch(e){}}},true)});
})();
JS;
    public function storage(int $uid, array $g): array { return $this->repo->storageGet($uid, (int)$g['id']); }
    public function render(string $html, array $store): string {
        $d = json_encode((object)$store, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        $shim = '<script>' . str_replace('__DATA__', $d, self::SHIM) . '</script>';
        foreach (['/<head[^>]*>/i', '/<html[^>]*>/i'] as $re) if (preg_match($re, $html)) return preg_replace_callback($re, fn($m) => $m[0] . $shim, $html, 1);
        return $shim . $html;
    }
    public function kv(int $uid, array $g, array $b): array {
        $op = (string)($b['op'] ?? ''); $key = (string)($b['key'] ?? ''); $val = $b['value'] ?? null; $shared = !empty($b['shared']);
        if (!in_array($op, ['get', 'set', 'delete', 'list'], true) || mb_strlen($key) > 120 || ($op !== 'list' && $key === '')) throw new ApiException('Permintaan penyimpanan tidak valid', 422);
        if ($op === 'set' && (!is_string($val) || strlen($val) > 262144)) throw new ApiException('Nilai terlalu besar (maks 256 KB)', 413);
        try { $r = $this->repo->kv($uid, (int)$g['id'], $op, $key, $op === 'set' ? $val : null, $shared); }
        catch (\OverflowException $e) { throw new ApiException('Penyimpanan game penuh', 413); }
        return $op === 'list' ? ['keys' => $r] : ['value' => $r];
    }
    public function saveStorage(int $uid, array $g, mixed $items): void {
        if (!is_array($items) || count($items) > 100) throw new ApiException('Data penyimpanan tidak valid', 422);
        $clean = [];
        foreach ($items as $k => $v) {
            $k = (string)$k;
            if ($k === '' || mb_strlen($k) > 128 || ($v !== null && (!is_string($v) || strlen($v) > 65536))) throw new ApiException('Data penyimpanan tidak valid', 422);
            $clean[$k] = $v;
        }
        try { $this->repo->storageApply($uid, (int)$g['id'], $clean); }
        catch (\OverflowException $e) { throw new ApiException('Penyimpanan game penuh (maks 200 kunci / 1 MB)', 413); }
    }
    public function installed(int $uid, array $g): bool { return $this->repo->isInstalled($uid, (int)$g['id']); }
}
