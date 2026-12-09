(() => {
'use strict'; // Modul Space Defender: terisolasi dari game lain
const $ = s => document.querySelector(s), SLOT = 'main', API = '../../api/index.php/games/space-defender/save';
const csrf = document.querySelector('meta[name=csrf]').content;
let snd = true, ac; addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'gametab:sound') snd = !!e.data.on; });
const beep = (f, d) => { if (!snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + d); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) {} };
document.addEventListener('pointerdown', e => { if (e.target.closest('button')) beep(520, .05); });
let la = 0; ['keydown', 'pointerdown', 'pointermove'].forEach(ev => document.addEventListener(ev, () => { const n = Date.now(); if (n - la > 3000) { la = n; parent.postMessage({type: 'gametab:activity'}, location.origin); } }));
const say = (m, bad) => { const e = $('#msg'); e.textContent = m; e.className = bad ? 'bad' : 'ok'; if (typeof fitCanvas === 'function') fitCanvas(); };
window.onerror = m => say('Game error: ' + m, 1);
let S, ship = {x: 240}, bl = [], en = [], eb = [], dir = 1, last = 0, cd = 0, keys = {}, paused = false, over = false, dirty = false, lastT = '';
const fresh = () => ({v: 1, level: 1, score: 0, hp: 3, kills: 0, secs: 0});
function wave() { en = []; bl = []; eb = []; dir = 1; for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) en.push({x: 60 + c * 70, y: 30 + r * 40, w: 28, h: 20}); }
async function save() {
  say('Menyimpan…');
  try {
    const r = await fetch(API, {method: 'POST', credentials: 'same-origin', headers: {'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({slot: SLOT, save_version: 1, data: S})});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
    dirty = false; const u = j.unlocked || []; say((over ? 'Game over! Skor ' + S.score + ' tersimpan' : 'Tersimpan ke server') + (u.length ? ' · Pencapaian terbuka: ' + u.join(', ') : ''));
  } catch (e) { say('GAGAL menyimpan: ' + e.message + ' (tekan Simpan untuk mencoba lagi)', 1); }
}
function hit() { S.hp--; dirty = true; beep(120, .2); if (S.hp <= 0) { over = true; save(); } }
function shoot() { if (cd > 0 || paused || over) return; cd = .3; bl.push({x: ship.x, y: 296}); beep(660, .04); }
function update(dt) {
  const mv = ((keys.ArrowRight || keys.d) ? 1 : 0) - ((keys.ArrowLeft || keys.a) ? 1 : 0); ship.x = Math.max(16, Math.min(464, ship.x + mv * 200 * dt));
  cd -= dt; if (keys[' ']) shoot();
  bl.forEach(b => b.y -= 360 * dt); eb.forEach(b => b.y += (140 + S.level * 12) * dt);
  let edge = false; en.forEach(e => { e.x += (40 + S.level * 12) * dt * dir; if (e.x < 10 || e.x > 442) edge = true; });
  if (edge) { dir *= -1; en.forEach(e => e.y += 14); }
  if (en.length && Math.random() < dt * (.6 + S.level * .15)) { const e = en[Math.random() * en.length | 0]; eb.push({x: e.x + 14, y: e.y + 20}); }
  bl = bl.filter(b => { const i = en.findIndex(e => b.x > e.x && b.x < e.x + e.w && b.y > e.y && b.y < e.y + e.h); if (i >= 0) { en.splice(i, 1); S.kills++; S.score += 10; dirty = true; beep(300, .08); return false; } return b.y > 0; });
  eb = eb.filter(b => { if (Math.abs(b.x - ship.x) < 16 && b.y > 292 && b.y < 312) { hit(); return false; } return b.y < 320; });
  if (!over && en.some(e => e.y + e.h >= 290)) { hit(); wave(); }
  if (!over && !en.length) { S.score += 50; S.level++; dirty = true; wave(); beep(900, .12); save(); } // autosave tiap gelombang
}
function draw() {
  const c = $('#cv').getContext('2d'); c.fillStyle = '#070b1a'; c.fillRect(0, 0, 480, 320);
  c.fillStyle = '#4dd0ff'; c.beginPath(); c.moveTo(ship.x, 292); c.lineTo(ship.x - 14, 316); c.lineTo(ship.x + 14, 316); c.fill();
  c.fillStyle = '#5be39a'; en.forEach(e => c.fillRect(e.x, e.y, e.w, e.h));
  c.fillStyle = '#ffd43b'; bl.forEach(b => c.fillRect(b.x - 1, b.y, 3, 10)); c.fillStyle = '#ff4d6d'; eb.forEach(b => c.fillRect(b.x - 1, b.y, 3, 10));
  const t = `Gelombang ${S.level} · Skor ${S.score} · HP ${S.hp} · ${S.secs}s${paused ? ' · JEDA' : ''}${over ? ' · GAME OVER' : ''}`; if (t !== lastT) { lastT = t; $('#st').textContent = t; }
}
function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!paused && !over) update(dt); draw(); requestAnimationFrame(loop); }
async function init() {
  S = fresh();
  if (!new URLSearchParams(location.search).has('new')) {
    try { const r = await fetch(API + '?slot=' + SLOT, {credentials: 'same-origin'}); if (r.ok) { S = (await r.json()).save.data; if (S.hp < 1) S = fresh(); say('Progres dimuat dari server'); } else if (r.status !== 404) say('Gagal memuat save (HTTP ' + r.status + ')', 1); }
    catch (e) { say('Tidak bisa terhubung ke server', 1); }
  }
  wave(); requestAnimationFrame(loop); setInterval(() => { if (!paused && !over) S.secs++; }, 1000);
}
document.addEventListener('keydown', e => { keys[e.key] = true; if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault(); if (e.key === 'p') $('#ps').click(); });
document.addEventListener('keyup', e => keys[e.key] = false);
document.querySelector('.dp').addEventListener('pointerdown', e => { const k = e.target.dataset.k; if (k !== undefined) keys[k] = true; });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => document.querySelector('.dp').addEventListener(ev, () => { keys.ArrowLeft = keys.ArrowRight = keys[' '] = false; }));
$('#sv').onclick = save;
$('#rs').onclick = () => { S = fresh(); over = false; paused = false; dirty = true; wave(); say('Permainan baru dimulai.'); };
$('#ps').onclick = () => { paused = !paused; $('#ps').textContent = paused ? 'Lanjut' : 'Jeda'; };
$('#bk').onclick = () => { if (dirty && !over && !confirm('Ada progres belum disimpan. Keluar?')) return; parent.postMessage({type: 'gametab:exit'}, location.origin); };
function fitCanvas() { const cv = document.getElementById('cv'); let used = 0; [...document.body.children].forEach(e => { if (e !== cv && e.tagName !== 'SCRIPT') used += e.offsetHeight + 8; });
  const k = Math.max(.3, Math.min(3.5, (innerWidth - 12) / 480, (innerHeight - used - 10) / 320)); cv.style.width = Math.floor(480 * k) + 'px'; cv.style.height = Math.floor(320 * k) + 'px'; }
addEventListener('resize', fitCanvas); addEventListener('touchstart', () => { document.body.classList.add('touch'); fitCanvas(); }, {once: true, passive: true}); fitCanvas();
init();
})();
