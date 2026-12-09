(() => {
'use strict'; // Modul Dungeon Explorer: terisolasi dari game lain
const $ = s => document.querySelector(s), SLOT = 'main', API = '../../api/index.php/games/dungeon-explorer/save';
const csrf = document.querySelector('meta[name=csrf]').content;
let snd = true, ac; addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'gametab:sound') snd = !!e.data.on; });
const beep = (f, d) => { if (!snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) {} };
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) beep(520, .05); });
let la = 0; ['keydown', 'pointerdown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { const n = Date.now(); if (n - la > 3000) { la = n; parent.postMessage({type: 'gametab:activity'}, location.origin); } }));
const say = (m, bad) => { const e = $('#msg'); e.textContent = m; e.className = bad ? 'bad' : 'ok'; if (typeof fitCanvas === 'function') fitCanvas(); };
window.onerror = m => say('Game error: ' + m, 1);
const MAPS = [['###############','#p..t...#....e#','#.##.##.#.###.#','#.#k..#...#...#','#.####.##.#.###','#...e#...#.t..#','#.##.###.######','#h..t...D....g#','###############'],['###############','#p.t..#...e..t#','#.###.#.#####.#','#...#.#.#.....#','###.#.#.#.###.#','#k..#.###.#t..#','#.###.#####.#.#','#h..e...D...#g#','###############']];
const T = 32, W = 15, H = 9;
let S, dirty = false, paused = false, over = false;
const tile = (l, x, y) => (MAPS[l - 1][y] || '')[x];
const spawn = l => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile(l, x, y) === 'p') return [x, y]; };
const fresh = () => { const [x, y] = spawn(1); return {v: 1, level: 1, x, y, hp: 5, keys: 0, gold: 0, kills: 0, score: 0, secs: 0, taken: [], opened: [], dead: []}; };
async function save(final) {
  say('Menyimpan…');
  try {
    const r = await fetch(API, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({slot: SLOT, save_version: 1, data: S})});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    dirty = false; const u = j.unlocked || []; say((over ? 'Selesai! Skor ' + S.score + ' tersimpan' : 'Tersimpan ke server') + (u.length ? ' · Pencapaian terbuka: ' + u.join(', ') : ''));
  } catch (e) { say('GAGAL menyimpan: ' + e.message + ' (tekan Simpan untuk mencoba lagi)', 1); }
}
function draw() {
  const c = $('#cv').getContext('2d'), R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); }; c.clearRect(0, 0, 480, 288);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = tile(S.level, x, y), i = y * W + x, px = x * T, py = y * T;
    R(px, py, T, T, t === '#' ? '#57534e' : '#1c1917'); if (t === '#') R(px + 2, py + 2, T - 4, T - 4, '#44403c');
    if (t === 'k' && !S.taken.includes(i)) { c.fillStyle = '#facc15'; c.beginPath(); c.arc(px + 12, py + 16, 6, 0, 7); c.fill(); R(px + 16, py + 14, 12, 4, '#facc15'); }
    if (t === 't' && !S.taken.includes(i)) { c.fillStyle = '#22d3ee'; c.beginPath(); c.moveTo(px + 16, py + 6); c.lineTo(px + 26, py + 16); c.lineTo(px + 16, py + 26); c.lineTo(px + 6, py + 16); c.fill(); }
    if (t === 'h' && !S.taken.includes(i)) { R(px + 11, py + 8, 10, 4, '#e5e7eb'); R(px + 9, py + 12, 14, 14, '#ec4899'); }
    if (t === 'D' && !S.opened.includes(i)) { R(px + 3, py + 2, 26, 28, '#92400e'); R(px + 21, py + 15, 4, 4, '#facc15'); }
    if (t === 'e' && !S.dead.includes(i)) { c.fillStyle = '#ef4444'; c.beginPath(); c.arc(px + 16, py + 17, 11, 0, 7); c.fill(); R(px + 10, py + 13, 4, 4, '#fff'); R(px + 18, py + 13, 4, 4, '#fff'); }
    if (t === 'g') { R(px + 3, py + 3, 26, 26, '#16a34a'); for (let k = 0; k < 4; k++) R(px + 6 + k * 3, py + 22 - k * 5, 20 - k * 3, 4, '#bbf7d0'); }
  }
  R(S.x * T + 6, S.y * T + 6, 20, 20, '#60a5fa'); R(S.x * T + 11, S.y * T + 12, 4, 4, '#0b1020'); R(S.x * T + 18, S.y * T + 12, 4, 4, '#0b1020');
  $('#st').textContent = `Lantai ${S.level}/${MAPS.length} · HP ${S.hp}/5 · Kunci ${S.keys} · Harta ${S.gold} · Skor ${S.score} · ${S.secs}s${paused ? ' · JEDA' : ''}`;
}
function move(dx, dy) {
  if (paused || over) return; const nx = S.x + dx, ny = S.y + dy, t = tile(S.level, nx, ny), i = ny * W + nx; if (!t || t === '#') return;
  if (t === 'D' && !S.opened.includes(i)) { if (S.keys < 1) return say('Pintu terkunci. Cari kuncinya!', 1); S.keys--; S.opened.push(i); beep(500, .1); say('Pintu terbuka'); }
  S.x = nx; S.y = ny; dirty = true;
  if ('kth'.includes(t) && !S.taken.includes(i) && (t !== 'h' || S.hp < 5)) { S.taken.push(i); if (t === 'k') { S.keys++; beep(900, .08); } else if (t === 't') { S.gold++; S.score += 10; beep(1000, .08); } else { S.hp++; beep(700, .1); } }
  else if (t === 'e' && !S.dead.includes(i)) { S.dead.push(i); S.kills++; S.score += 20; S.hp--; beep(150, .2); if (S.hp <= 0) { over = true; say('Game over!', 1); save(); } }
  else if (t === 'g') { S.score += 100; if (S.level >= MAPS.length) { over = true; say('Kamu menaklukkan dungeon!'); save(); } else { S.level++; [S.x, S.y] = spawn(S.level); S.taken = []; S.opened = []; S.dead = []; save(); } } // checkpoint tiap lantai
  draw();
}
function restart() { S = fresh(); over = false; paused = false; dirty = true; say('Permainan baru dimulai.'); draw(); }
async function init() {
  S = fresh();
  if (!new URLSearchParams(location.search).has('new')) {
    try { const r = await fetch(API + '?slot=' + SLOT, {credentials: 'same-origin'}); if (r.ok) { S = (await r.json()).save.data; if (S.hp < 1) S = fresh(); say('Progres dimuat dari server'); } else if (r.status !== 404) say('Gagal memuat save (HTTP ' + r.status + ')', 1); }
    catch (e) { say('Tidak bisa terhubung ke server', 1); }
  }
  draw(); setInterval(() => { if (!paused && !over) { S.secs++; draw(); } }, 1000);
}
document.addEventListener('keydown', e => {
  const k = {ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0]}[e.key];
  if (k) { e.preventDefault(); move(...k); } else if (e.key === 'p') $('#ps').click();
});
document.querySelector('.dp').onclick = e => { const d = e.target.dataset.d; if (d) move(...d.split(',').map(Number)); };
$('#sv').onclick = () => save(); $('#rs').onclick = restart;
$('#ps').onclick = () => { paused = !paused; $('#ps').textContent = paused ? 'Lanjut' : 'Jeda'; draw(); };
$('#bk').onclick = () => { if (dirty && !over && !confirm('Ada progres belum disimpan. Keluar?')) return; parent.postMessage({type: 'gametab:exit'}, location.origin); };
function fitCanvas() { const cv = document.getElementById('cv'); let used = 0; [...document.body.children].forEach(e => { if (e !== cv && e.tagName !== 'SCRIPT') used += e.offsetHeight + 8; });
  const k = Math.max(.3, Math.min(3.5, (innerWidth - 12) / 480, (innerHeight - used - 10) / 288)); cv.style.width = Math.floor(480 * k) + 'px'; cv.style.height = Math.floor(288 * k) + 'px'; }
addEventListener('resize', fitCanvas); addEventListener('touchstart', () => { document.body.classList.add('touch'); fitCanvas(); }, {once: true, passive: true}); fitCanvas();
init();
})();
