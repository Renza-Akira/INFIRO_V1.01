(() => {
'use strict'; // Modul Puzzle Blocks: terisolasi dari game lain
const $ = s => document.querySelector(s), SLOT = 'main', API = '../../api/index.php/games/puzzle-blocks/save';
const csrf = document.querySelector('meta[name=csrf]').content;
let snd = true, ac; addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'gametab:sound') snd = !!e.data.on; });
const beep = (f, d) => { if (!snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) {} };
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) beep(520, .05); });
let la = 0; ['keydown', 'pointerdown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { const n = Date.now(); if (n - la > 3000) { la = n; parent.postMessage({type: 'gametab:activity'}, location.origin); } }));
const say = (m, bad) => { const e = $('#msg'); e.textContent = m; e.className = bad ? 'bad' : 'ok'; if (typeof fitCanvas === 'function') fitCanvas(); };
window.onerror = m => say('Game error: ' + m, 1);
const N = 8, C = 40, COL = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
const SH = [[[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [0, 1]], [[0, 0], [1, 0], [1, 1], [1, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]]];
let S, board, tray = [], sel = -1, hov = null, dirty = false, paused = false, over = false;
const fresh = () => ({v: 1, level: 1, score: 0, lines: 0, moves: 0, secs: 0, board: '0'.repeat(64)});
const lvl = sc => Math.min(10, 1 + Math.floor(sc / 200));
const dims = p => [Math.max(...p.s.map(a => a[0])) + 1, Math.max(...p.s.map(a => a[1])) + 1];
const fits = (p, x, y) => p.s.every(([a, b]) => { const X = x + a, Y = y + b; return X >= 0 && Y >= 0 && X < N && Y < N && !board[Y * N + X]; });
const canAny = p => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(p, x, y)) return true; return false; };
function deal() { tray = [0, 1, 2].map(() => ({s: SH[Math.random() * SH.length | 0], c: Math.random() * COL.length | 0, used: false})); sel = -1; }
async function save(final) {
  say('Menyimpan…');
  try {
    const r = await fetch(API, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({slot: SLOT, save_version: 1, data: S})});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    dirty = false; const u = j.unlocked || []; say((over ? 'Selesai! Skor ' + S.score + ' tersimpan' : 'Tersimpan ke server') + (u.length ? ' · Pencapaian terbuka: ' + u.join(', ') : ''));
  } catch (e) { say('GAGAL menyimpan: ' + e.message + ' (tekan Simpan untuk mencoba lagi)', 1); }
}
function place(x, y) {
  const p = tray[sel]; if (!p || p.used || !fits(p, x, y)) return beep(150, .1);
  p.s.forEach(([a, b]) => board[(y + b) * N + x + a] = 1); p.used = true; sel = -1; S.moves++; S.score += p.s.length;
  const rows = [], cols = [];
  for (let i = 0; i < N; i++) { if (board.slice(i * N, i * N + N).every(Boolean)) rows.push(i); if ([...Array(N).keys()].every(r => board[r * N + i])) cols.push(i); }
  rows.forEach(r => { for (let k = 0; k < N; k++) board[r * N + k] = 0; }); cols.forEach(c => { for (let k = 0; k < N; k++) board[k * N + c] = 0; });
  const n = rows.length + cols.length; if (n) { S.lines += n; S.score += n * 10; beep(900, .12); } else beep(500, .05);
  const up = lvl(S.score) > S.level; S.level = lvl(S.score); S.board = board.join(''); dirty = true;
  if (tray.every(t => t.used)) deal();
  if (S.level >= 10) { over = true; say('Kamu menang! Level 10 tercapai.'); save(); }
  else if (!tray.some(t => !t.used && canAny(t))) { over = true; say('Tidak ada blok yang muat. Game over!', 1); save(); }
  else if (up) { beep(1100, .15); save(); } // autosave tiap naik level
  draw();
}
function draw() {
  const c = $('#cv').getContext('2d'), R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); }; R(0, 0, 320, 430, '#0b1020');
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { R(x * C + 1, y * C + 1, C - 2, C - 2, board[y * N + x] ? '#60a5fa' : '#16204a'); }
  const p = tray[sel]; if (p && hov) { const ok = fits(p, hov[0], hov[1]); c.globalAlpha = .55; p.s.forEach(([a, b]) => R((hov[0] + a) * C + 1, (hov[1] + b) * C + 1, C - 2, C - 2, ok ? '#22c55e' : '#ef4444')); c.globalAlpha = 1; }
  tray.forEach((t, i) => { const x0 = 10 + i * 105; R(x0, 336, 98, 86, i === sel ? '#2a3a7a' : '#16204a'); if (!t.used) t.s.forEach(([a, b]) => R(x0 + 8 + a * 20, 344 + b * 20, 18, 18, COL[t.c])); });
  $('#st').textContent = `Level ${S.level}/10 · Skor ${S.score} · Baris ${S.lines} · ${S.secs}s${paused ? ' · JEDA' : ''}${over ? ' · SELESAI' : ''}`;
}
const pos = e => { const cv = $('#cv'), r = cv.getBoundingClientRect(), k = 320 / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
const anchor = (x, y) => { const [w, h] = dims(tray[sel]); return [Math.floor(x / C) - Math.floor(w / 2), Math.floor(y / C) - Math.floor(h / 2)]; };
$('#cv').addEventListener('pointermove', e => { if (sel < 0 || over || paused) return; const [x, y] = pos(e); hov = y < 320 ? anchor(x, y) : null; draw(); });
$('#cv').addEventListener('pointerdown', e => {
  if (over || paused) return; const [x, y] = pos(e);
  if (y >= 330) { const i = Math.floor((x - 10) / 105); if (tray[i] && !tray[i].used) { sel = i; hov = null; beep(520, .04); draw(); } }
  else if (sel >= 0 && y < 320) { const [ax, ay] = anchor(x, y); place(ax, ay); }
});
function restart() { S = fresh(); board = Array(64).fill(0); over = false; paused = false; dirty = true; deal(); say('Permainan baru dimulai.'); draw(); }
async function init() {
  S = fresh(); board = Array(64).fill(0);
  if (!new URLSearchParams(location.search).has('new')) {
    try { const r = await fetch(API + '?slot=' + SLOT, {credentials: 'same-origin'}); if (r.ok) { S = (await r.json()).save.data; board = [...S.board].map(Number); say('Progres dimuat dari server'); } else if (r.status !== 404) say('Gagal memuat save (HTTP ' + r.status + ')', 1); }
    catch (e) { say('Tidak bisa terhubung ke server', 1); }
  }
  deal(); if (!tray.some(t => canAny(t))) { S = fresh(); board = Array(64).fill(0); }
  draw(); setInterval(() => { if (!paused && !over) { S.secs++; draw(); } }, 1000);
}
document.addEventListener('keydown', e => { if (e.key === 'p') $('#ps').click(); });
$('#sv').onclick = () => save(); $('#rs').onclick = restart;
$('#ps').onclick = () => { paused = !paused; $('#ps').textContent = paused ? 'Lanjut' : 'Jeda'; draw(); };
$('#bk').onclick = () => { if (dirty && !over && !confirm('Ada progres belum disimpan. Keluar?')) return; parent.postMessage({type: 'gametab:exit'}, location.origin); };
function fitCanvas() { const cv = document.getElementById('cv'); let used = 0; [...document.body.children].forEach(e => { if (e !== cv && e.tagName !== 'SCRIPT') used += e.offsetHeight + 8; });
  const k = Math.max(.3, Math.min(3.5, (innerWidth - 12) / 320, (innerHeight - used - 10) / 430)); cv.style.width = Math.floor(320 * k) + 'px'; cv.style.height = Math.floor(430 * k) + 'px'; }
addEventListener('resize', fitCanvas); addEventListener('touchstart', () => { document.body.classList.add('touch'); fitCanvas(); }, {once: true, passive: true}); fitCanvas();
init();
})();
