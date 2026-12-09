<?php
namespace App\Services;
use App\Core\ApiException;
use App\Repositories\FileRepository;
/** Upload aman: whitelist ekstensi, cek MIME asli (finfo), nama acak dari server, kuota per user. */
class FileService {
    const MAX = 5242880, QUOTA = 209715200, LIMIT = ['music' => 20971520, 'video' => 36700160];
    const TYPES = ['jpg'=>['image/jpeg','photo'],'jpeg'=>['image/jpeg','photo'],'png'=>['image/png','photo'],'gif'=>['image/gif','photo'],'webp'=>['image/webp','photo'],
        'mp3'=>['audio/mpeg|audio/mp3|audio/x-mpeg|audio/x-mpeg-3|audio/mpeg3','music'],'wav'=>['audio/x-wav|audio/wav|audio/wave|audio/vnd.wave','music'],'ogg'=>['audio/ogg|application/ogg|audio/x-ogg|video/ogg','music'],
        'mp4'=>['video/mp4|video/x-m4v|audio/mp4|application/mp4','video'],'pdf'=>['application/pdf','file'],'txt'=>['text/plain','file'],'md'=>['text/plain|text/markdown','file'],'csv'=>['text/plain|text/csv|application/csv','file']];
    public function __construct(private FileRepository $repo) {}
    public function path(int $uid, string $stored): string { return __DIR__ . '/../../storage/uploads/' . $uid . '/' . $stored; }
    public function upload(int $uid, ?array $f): array {
        if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) throw new ApiException('Upload gagal (file kosong atau melebihi batas server)', 400);
        $ext = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
        if (!isset(self::TYPES[$ext])) throw new ApiException('Tipe file tidak diizinkan', 415);
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']); [$ok, $cat] = self::TYPES[$ext];
        $lim = self::LIMIT[$cat] ?? self::MAX;
        if ($f['size'] > $lim) throw new ApiException('Ukuran maksimal ' . intdiv($lim, 1048576) . ' MB untuk tipe ini', 413);
        // Deteksi MIME bisa beragam untuk MP3/MP4 asli (tag ID3 besar, cover album, dll) -> cek juga tanda tangan byte
        $head = (string)file_get_contents($f['tmp_name'], false, null, 0, 8192);
        $sniff = match ($ext) {
            'mp3' => str_starts_with($head, 'ID3') || preg_match('/\xFF[\xE0-\xFF]/', $head) === 1,
            'mp4' => substr($head, 4, 4) === 'ftyp',
            default => false,
        };
        $loose = $sniff && ($mime === 'application/octet-stream' || str_starts_with($mime, 'audio/') || str_starts_with($mime, 'video/'));
        if (!in_array($mime, explode('|', $ok), true) && !$loose) throw new ApiException('Isi file tidak sesuai ekstensinya (terdeteksi: ' . $mime . ')', 415);
        $mime = explode('|', $ok)[0]; // simpan MIME baku agar pemutaran/streaming benar
        if ($this->repo->usage($uid) + $f['size'] > self::QUOTA) throw new ApiException('Penyimpanan penuh (maks 200 MB)', 413);
        $dir = dirname($this->path($uid, 'x'));
        if (!is_dir($dir) && !mkdir($dir, 0775, true)) throw new \RuntimeException('mkdir gagal');
        $stored = bin2hex(random_bytes(16)) . '.' . $ext;
        if (!move_uploaded_file($f['tmp_name'], "$dir/$stored")) throw new \RuntimeException('move gagal');
        $name = mb_substr(preg_replace('/[\x00-\x1F\/\\\\]/', '', basename($f['name'])), 0, 100) ?: "file.$ext";
        try { return $this->repo->add($uid, $name, $stored, $mime, (int)$f['size'], $cat); }
        catch (\Throwable $t) { @unlink("$dir/$stored"); throw $t; }
    }
    public function delete(int $uid, array $f): void { $this->repo->delete($uid, (int)$f['id']); @unlink($this->path($uid, $f['stored_name'])); }
}
