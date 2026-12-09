(() => {
'use strict'; // Modul Pixel Quest: tidak ada variabel global, error ditampilkan di halaman game sendiri
const $ = s => document.querySelector(s), SLOT = 'main', API = '../../api/index.php/games/pixel-quest/save';
const csrf = document.querySelector('meta[name=csrf]').content;
let snd = true, ac; addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'gametab:sound') snd = !!e.data.on; });
const beep = (f, d) => { if (!snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) {} };
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) beep(520, .05); });
let la = 0; ['keydown', 'pointerdown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { const n = Date.now(); if (n - la > 3000) { la = n; parent.postMessage({type: 'gametab:activity'}, location.origin); } }));
const say = (m, bad) => { const e = $('#msg'); e.textContent = m; e.className = bad ? 'bad' : 'ok'; if (typeof fitCanvas === 'function') fitCanvas(); };
window.onerror = m => say('Game error: ' + m, 1);
const MAPS = [[
'###############','#p..c...#..c..#','#.##.##.#.##..#','#.#c..#...#.c.#','#.#.#.#.###.#.#','#...#c..#...#.#','###.####.#.##.#','#c....x....c.g#','###############'],[
'###############','#p.c...x...c..#','#.###.###.###.#','#.....c.....x.#','#.###.###.###.#','#c...x...c....#','#.###.###.###.#','#..c.......c.g#','###############']];
const T = 32, W = 15, H = 9;
let S, dirty = false, paused = false, over = false;
const tile = (l, x, y) => (MAPS[l - 1][y] || '')[x];
const spawn = l => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(l, x, y) === 'p') return [x, y]; };
const fresh = () => { const [x, y] = spawn(1); return {v: 1, level: 1, x, y, coins: 0, score: 0, hp: 3, collected: [], secs: 0}; };
const taken = (x, y) => S.collected.includes(y * W + x);
function draw() {
  const c = $('#cv').getContext('2d'); c.clearRect(0, 0, 480, 288);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tile(S.level, x, y); c.fillStyle = t === '#' ? '#34508f' : '#10162e'; c.fillRect(x * T, y * T, T, T);
    if (t === 'c' && !taken(x, y)) { c.fillStyle = '#ffd43b'; c.beginPath(); c.arc(x * T + 16, y * T + 16, 7, 0, 7); c.fill(); }
    if (t === 'x') { c.fillStyle = '#ff4d6d'; c.fillRect(x * T + 6, y * T + 6, 20, 20); }
    if (t === 'g') { c.fillStyle = '#37d67a'; c.fillRect(x * T + 4, y * T + 4, 24, 24); }
  }
  c.fillStyle = '#4dd0ff'; c.fillRect(S.x * T + 4, S.y * T + 4, 24, 24); c.fillStyle = '#0b1020'; c.fillRect(S.x * T + 10, S.y * T + 11, 4, 4); c.fillRect(S.x * T + 18, S.y * T + 11, 4, 4);
  $('#st').textContent = `Lv ${S.level}/${MAPS.length} · Koin ${S.coins} · Skor ${S.score} · HP ${S.hp} · ${S.secs}s${paused ? ' · JEDA' : ''}`;
}
async function save() {
  if (over) return say('Game sudah berakhir, tidak bisa disimpan. Tekan "Main ulang".', 1);
  say('Menyimpan…');
  try {
    const r = await fetch(API, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({slot: SLOT, save_version: 1, data: S})});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    dirty = false; const u = j.unlocked || []; say('Tersimpan ke server' + (u.length ? ' · Pencapaian terbuka: ' + u.join(', ') : ''));
  } catch (e) { say('GAGAL menyimpan: ' + e.message + ' (tekan Simpan untuk mencoba lagi)', 1); }
}
function move(dx, dy) {
  if (paused || over) return; const nx = S.x + dx, ny = S.y + dy, t = tile(S.level, nx, ny);
  if (!t || t === '#') return; S.x = nx; S.y = ny; dirty = true;
  if (t === 'c' && !taken(nx, ny)) { S.collected.push(ny * W + nx); S.coins++; S.score += 10; beep(880, .07); }
  else if (t === 'x') { S.hp--; beep(150, .2); if (S.hp <= 0) { over = true; say('Game over! Tekan "Main ulang".', 1); } }
  else if (t === 'g') {
    S.score += 100;
    if (S.level >= MAPS.length) { over = true; say('Kamu menang! Skor akhir ' + S.score); }
    else { S.level++; [S.x, S.y] = spawn(S.level); S.collected = []; save(); } // autosave tiap level selesai
  }
  draw();
}
function restart() { S = fresh(); over = false; paused = false; dirty = true; say('Permainan baru dimulai.'); draw(); }
async function init() {
  S = fresh();
  if (!new URLSearchParams(location.search).has('new')) {
    try { const r = await fetch(API + '?slot=' + SLOT, {credentials: 'same-origin'}); if (r.ok) { S = (await r.json()).save.data; say('Progres dimuat dari server'); } else if (r.status !== 404) say('Gagal memuat save (HTTP ' + r.status + ')', 1); }
    catch (e) { say('Tidak bisa terhubung ke server', 1); }
  }
  draw(); setInterval(() => { if (!paused && !over) { S.secs++; draw(); } }, 1000);
}
document.addEventListener('keydown', e => {
  const k = {ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0]}[e.key];
  if (k) { e.preventDefault(); move(...k); } else if (e.key === 'p') $('#ps').click();
});
document.querySelector('.dp').onclick = e => { const d = e.target.dataset.d; if (d) move(...d.split(',').map(Number)); };
$('#sv').onclick = save; $('#rs').onclick = restart;
$('#ps').onclick = () => { paused = !paused; $('#ps').textContent = paused ? 'Lanjut' : 'Jeda'; draw(); };
$('#bk').onclick = () => { if (dirty && !confirm('Ada progres belum disimpan. Keluar?')) return; parent.postMessage({type: 'gametab:exit'}, location.origin); };
function fitCanvas() { const cv = document.getElementById('cv'); let used = 0; [...document.body.children].forEach(e => { if (e !== cv && e.tagName !== 'SCRIPT') used += e.offsetHeight + 8; });
  const k = Math.max(.3, Math.min(3.5, (innerWidth - 12) / 480, (innerHeight - used - 10) / 288)); cv.style.width = Math.floor(480 * k) + 'px'; cv.style.height = Math.floor(288 * k) + 'px'; }
addEventListener('resize', fitCanvas); addEventListener('touchstart', () => { document.body.classList.add('touch'); fitCanvas(); }, {once: true, passive: true}); fitCanvas();
init();
})();
