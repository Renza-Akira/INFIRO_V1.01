/* ChatCuy - klien. Vanilla JS (ES6) + Fetch API. Polling lewat api/sync.php (siap diganti WebSocket). */
(() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const S = {
  me: null, csrf: '', convs: [], active: null, msgs: [], ids: new Set(), lastId: 0, hasMore: false,
  replyTo: null, view: 'chats', q: '', foundUsers: [], timer: null, seen: null,
  typingSent: 0, typingNames: [], sending: false, mode: 'login', permAsked: false,
};

/* ---------------- util ---------------- */
async function api(path, { method = 'GET', body } = {}) {
  const opt = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (method !== 'GET') {
    opt.headers['Content-Type'] = 'application/json';
    opt.headers['X-CSRF-Token'] = S.csrf;
    opt.body = JSON.stringify(body || {});
  }
  let r, j;
  try { r = await fetch(path, opt); j = await r.json(); }
  catch { throw Object.assign(new Error('Tidak dapat terhubung ke server.'), { status: 0 }); }
  if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || 'Terjadi kesalahan.'), { status: r.status });
  return j;
}
const pad = n => String(n).padStart(2, '0');
const hm = ts => { const d = new Date(ts * 1000); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const sameDay = (a, b) => a.toDateString() === b.toDateString();
function isYesterday(d) { const y = new Date(); y.setDate(y.getDate() - 1); return sameDay(d, y); }
function dayLabel(ts) {
  const d = new Date(ts * 1000);
  if (sameDay(d, new Date())) return 'Hari ini';
  if (isYesterday(d)) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
function listTime(ts) {
  const d = new Date(ts * 1000);
  if (sameDay(d, new Date())) return hm(ts);
  if (isYesterday(d)) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
}
function seenText(c) {
  if (c.online) return 'online';
  if (!c.last_seen) return 'offline';
  const d = new Date(c.last_seen * 1000);
  const pre = sameDay(d, new Date()) ? 'hari ini' : isYesterday(d) ? 'kemarin' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  return `terakhir dilihat ${pre} pukul ${hm(c.last_seen)}`;
}
function avatar(name, id, online) {
  const ch = (String(name || '?').trim()[0] || '?').toUpperCase();
  return `<div class="av" style="--h:${(Number(id) * 47) % 360}">${esc(ch)}${online ? '<i class="dot"></i>' : ''}</div>`;
}
const TICK = '<svg viewBox="0 0 17 11"><path d="M1 5.8l3.4 3.4L10.5 1.6"/><path class="second" d="M7 8.6l.6.6L15.5 1.6"/></svg>';
const tick = st => `<span class="tick ${st}" aria-label="${st}">${TICK}</span>`;
function toast(title, text = '', { error = false, onClick } = {}) {
  const el = document.createElement('div');
  el.className = 'toast neu' + (error ? ' error' : '');
  el.innerHTML = `<div class="grow"><strong>${esc(title)}</strong>${text ? `<small>${esc(text)}</small>` : ''}</div>`;
  el.onclick = () => { el.remove(); onClick && onClick(); };
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), error ? 5000 : 4500);
}
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('cc_theme', t); } catch {} }
function initTheme() {
  let t = null; try { t = localStorage.getItem('cc_theme'); } catch {}
  if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
}

/* ---------------- auth ---------------- */
function setMode(m) {
  S.mode = m;
  document.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  document.querySelectorAll('.reg-only').forEach(e => e.hidden = m !== 'register');
  $('#authBtn').textContent = m === 'login' ? 'Masuk' : 'Buat Akun';
  $('#fPass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
  $('#authErr').textContent = '';
}
async function submitAuth(e) {
  e.preventDefault();
  const btn = $('#authBtn'); btn.disabled = true; $('#authErr').textContent = '';
  const body = { email: $('#fEmail').value.trim(), password: $('#fPass').value };
  if (S.mode === 'register') { body.phone = $('#fPhone').value.trim(); body.name = $('#fName').value.trim(); }
  try {
    const d = await api('api/auth.php?action=' + S.mode, { method: 'POST', body });
    S.me = d.me; S.csrf = d.csrf; $('#fPass').value = '';
    startApp();
  } catch (err) { $('#authErr').textContent = err.message; }
  btn.disabled = false;
}

/* ---------------- app start ---------------- */
function startApp() {
  $('#auth').hidden = true; $('#app').hidden = false;
  renderMe();
  refreshList().then(() => { S.seen = new Map(S.convs.map(c => [c.id, c.last ? c.last.id : 0])); });
  clearTimeout(S.timer); poll();
}
function renderMe() {
  $('#meAv').innerHTML = avatar(S.me.name, S.me.id, false);
  $('#meName').textContent = S.me.name;
  $('#meBio').textContent = S.me.bio;
}

/* ---------------- daftar percakapan ---------------- */
async function refreshList() {
  const d = await api('api/conversations.php?action=list');
  applyConvs(d.conversations); renderList();
}
function applyConvs(list) {
  S.convs = list;
  if (S.active) {
    const c = list.find(x => x.id === S.active.id);
    if (c) { S.active = c; updateHeader(); }
  }
  const total = list.reduce((n, c) => n + (c.muted ? 0 : c.unread), 0);
  const nb = $('#navBadge'); nb.hidden = total === 0; nb.textContent = total > 99 ? '99+' : total;
  document.title = (total ? `(${total}) ` : '') + 'ChatCuy';
}
function convItem(c) {
  const l = c.last;
  const pv = !l ? '<span>Belum ada pesan</span>'
    : `${l.mine && !l.deleted && l.status ? tick(l.status) : ''}<span>${l.deleted ? '🚫 ' : ''}${esc(l.preview)}</span>`;
  return `<div class="item${S.active && S.active.id === c.id ? ' on' : ''}${c.unread ? ' unread' : ''}" data-conv="${c.id}">
    ${avatar(c.name, c.other_id || c.id, c.online)}
    <div class="grow"><div class="top"><strong>${esc(c.name)}</strong><small>${l ? listTime(l.time) : ''}</small></div>
    <div class="bot"><div class="pv">${pv}</div>${c.unread ? `<span class="badge">${c.unread}</span>` : ''}</div></div></div>`;
}
function userItem(u) {
  return `<div class="item" data-user="${u.id}">${avatar(u.name, u.id, u.online)}
    <div class="grow"><div class="top"><strong>${esc(u.name)}</strong></div><div class="bot"><div class="pv">${esc(u.bio)}</div></div></div></div>`;
}
function renderList() {
  const box = $('#list');
  if (S.view === 'chats') {
    const q = S.q.toLowerCase();
    const convs = S.convs.filter(c => !q || (c.name || '').toLowerCase().includes(q));
    let h = '';
    if (!S.convs.length && !q) {
      h = `<div class="empty" style="padding:30px 10px"><h2>Selamat datang di ChatCuy</h2><p>Mulai percakapan dengan pengguna lain. Ketik nama, no HP, atau email temanmu di kolom pencarian.</p></div>`;
    }
    h += convs.map(convItem).join('');
    if (S.q.length >= 2) {
      h += '<div class="sec">Pengguna ChatCuy</div>';
      h += S.foundUsers.length ? S.foundUsers.map(userItem).join('') : '<div class="muted pad">Tidak ada pengguna yang cocok.</div>';
    }
    box.innerHTML = h;
  }
}
let searchTimer = 0, searchSeq = 0;
function onSearch() {
  S.q = $('#search').value.trim();
  if (S.view !== 'chats') setView('chats');
  renderList();
  clearTimeout(searchTimer);
  if (S.q.length < 2) { S.foundUsers = []; return; }
  const seq = ++searchSeq;
  searchTimer = setTimeout(async () => {
    try {
      const d = await api('api/users.php?q=' + encodeURIComponent(S.q));
      if (seq !== searchSeq) return;
      S.foundUsers = d.users; renderList();
    } catch {}
  }, 250);
}

/* ---------------- tampilan samping: obrolan / berbintang / profil ---------------- */
function setView(v) {
  S.view = v;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $('.search').hidden = v !== 'chats';
  if (v === 'chats') renderList();
  else if (v === 'starred') renderStarred();
  else renderProfile();
}
async function renderStarred() {
  const box = $('#list'); box.innerHTML = '<div class="muted pad">Memuat…</div>';
  try {
    const d = await api('api/messages.php?action=starred');
    if (S.view !== 'starred') return;
    box.innerHTML = '<div class="sec">Pesan berbintang</div>' + (d.messages.length
      ? d.messages.map(m => `<div class="starcard neu" data-star-conv="${m.conversation_id}" data-star-id="${m.id}">
          <small>${esc(m.mine ? 'Kamu' : m.sender_name)} · ${esc(dayLabel(m.time))} ${hm(m.time)}</small>
          <div>${esc(m.body).replace(/\n/g, '<br>')}</div></div>`).join('')
      : '<div class="muted pad">Belum ada pesan berbintang. Buka menu pesan lalu pilih “Bintangi”.</div>');
  } catch (e) { box.innerHTML = `<div class="pad err">${esc(e.message)}</div>`; }
}
function renderProfile() {
  $('#list').innerHTML = `<div class="form">
    <div style="text-align:center">${avatar(S.me.name, S.me.id, false).replace('class="av"', 'class="av" style="width:84px;height:84px;font-size:32px;margin:0 auto;--h:' + ((S.me.id * 47) % 360) + '"')}</div>
    <label>Nama<input class="neu-in" id="pName" maxlength="40" value="${esc(S.me.name)}"></label>
    <label>Bio<textarea class="neu-in" id="pBio" rows="2" maxlength="140">${esc(S.me.bio)}</textarea></label>
    <label>No. HP<input class="neu-in" id="pPhone" type="tel" value="${esc(S.me.phone)}"></label>
    <label>Email (identitas akun)<input class="neu-in" value="${esc(S.me.email)}" disabled></label>
    <p id="pMsg" class="err"></p>
    <button class="btn primary" id="pSave">Simpan profil</button>
    <hr style="border:0;height:1px;background:var(--sh-d);opacity:.4;width:100%">
    <label>Password lama<input class="neu-in" id="pOld" type="password" autocomplete="current-password"></label>
    <label>Password baru<input class="neu-in" id="pNew" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter"></label>
    <button class="btn" id="pPass">Ganti password</button>
    <button class="btn danger" id="pLogout">Keluar</button></div>`;
}
async function saveProfile() {
  const msg = $('#pMsg'); msg.style.color = ''; msg.textContent = '';
  try {
    const d = await api('api/auth.php?action=update_profile', { method: 'POST',
      body: { name: $('#pName').value, bio: $('#pBio').value, phone: $('#pPhone').value } });
    S.me = d.me; renderMe(); msg.style.color = 'var(--ok)'; msg.textContent = 'Profil disimpan.';
  } catch (e) { msg.textContent = e.message; }
}
async function changePass() {
  const msg = $('#pMsg'); msg.style.color = ''; msg.textContent = '';
  try {
    await api('api/auth.php?action=change_password', { method: 'POST', body: { old: $('#pOld').value, new: $('#pNew').value } });
    $('#pOld').value = $('#pNew').value = ''; msg.style.color = 'var(--ok)'; msg.textContent = 'Password diganti.';
  } catch (e) { msg.textContent = e.message; }
}
async function logout() {
  try { await api('api/auth.php?action=logout', { method: 'POST' }); } catch {}
  location.reload();
}

/* ---------------- buka percakapan ---------------- */
async function openDirect(userId) {
  try {
    const d = await api('api/conversations.php?action=open_direct', { method: 'POST', body: { account_id: Number(userId) } });
    let c = S.convs.find(x => x.id === d.conversation_id);
    if (!c) c = { id: d.conversation_id, type: 'direct', name: d.user.name, other_id: d.user.id, bio: d.user.bio, online: false, last_seen: null, unread: 0, muted: false, last: null };
    $('#search').value = ''; S.q = ''; S.foundUsers = [];
    setView('chats');
    await openConv(c);
  } catch (e) { toast('Gagal membuka obrolan', e.message, { error: true }); }
}
async function openConv(c) {
  try {
    const d = await api('api/messages.php?action=fetch&conversation_id=' + c.id);
    S.active = c; S.msgs = d.messages; S.ids = new Set(S.msgs.map(m => m.id));
    S.lastId = S.msgs.length ? S.msgs[S.msgs.length - 1].id : 0; S.hasMore = d.has_more;
    S.replyTo = null; S.typingNames = [];
    $('#empty').hidden = true; $('#chat').hidden = false; $('#app').classList.add('chat-open');
    $('#emoji').hidden = true;
    renderMessages(); updateHeader(); renderReplyBar(); renderList();
    markRead();
    if (matchMedia('(min-width:861px)').matches) $('#input').focus();
  } catch (e) { toast('Gagal memuat pesan', e.message, { error: true }); }
}
function closeConv() {
  S.active = null; S.msgs = []; S.ids = new Set(); S.lastId = 0;
  $('#chat').hidden = true; $('#empty').hidden = false; $('#app').classList.remove('chat-open'); renderList();
}
function updateHeader() {
  const c = S.active; if (!c) return;
  $('#peerAv').innerHTML = avatar(c.name, c.other_id || c.id, c.online);
  $('#peerName').textContent = c.name;
  $('#peerStatus').textContent = S.typingNames.length ? `${S.typingNames.join(', ')} sedang mengetik…` : (c.type === 'direct' ? seenText(c) : '');
  $('#peerStatus').style.color = S.typingNames.length || c.online ? 'var(--ok)' : '';
}

/* ---------------- render pesan ---------------- */
function msgHtml(m, prev) {
  let sep = '';
  if (!prev || !sameDay(new Date(prev.time * 1000), new Date(m.time * 1000))) sep = `<div class="day">${esc(dayLabel(m.time))}</div>`;
  let inner;
  if (m.deleted) {
    inner = `<div class="deleted">🚫 Pesan ini telah dihapus</div>`;
  } else {
    inner = (m.forwarded ? '<div class="fwd">↪ Diteruskan</div>' : '')
      + (m.reply ? `<div class="quote" data-goto="${m.reply.id}"><b>${esc(m.reply.name)}</b><span>${esc(m.reply.body)}</span></div>` : '')
      + `<div class="txt">${esc(m.body)}</div>`;
  }
  const meta = `<div class="meta">${m.starred ? '<span>⭐</span>' : ''}<span>${hm(m.time)}</span>${m.mine && !m.deleted && m.status ? tick(m.status) : ''}</div>`;
  const more = m.deleted ? '' : '<button class="more" data-act="menu" aria-label="Menu pesan">⌄</button>';
  const who = !m.mine && S.active && S.active.type === 'group' ? `<div class="sname">${esc(m.sender_name)}</div>` : '';
  return `${sep}<div class="row ${m.mine ? 'mine' : 'theirs'}" data-id="${m.id}"><div class="bubble">${who}${inner}${meta}${more}</div></div>`;
}
function renderMessages() {
  const box = $('#msgs');
  let h = S.hasMore ? '<button class="older neu" id="olderBtn">Muat pesan lama</button>' : '';
  S.msgs.forEach((m, i) => { h += msgHtml(m, S.msgs[i - 1]); });
  box.innerHTML = h; box.scrollTop = box.scrollHeight;
}
function nearBottom() { const b = $('#msgs'); return b.scrollHeight - b.scrollTop - b.clientHeight < 140; }
function appendMessages(list) {
  const box = $('#msgs'); const stick = nearBottom(); let added = false, incoming = false, mine = false;
  for (const m of list) {
    if (S.ids.has(m.id)) continue;
    const prev = S.msgs[S.msgs.length - 1];
    S.msgs.push(m); S.ids.add(m.id); S.lastId = Math.max(S.lastId, m.id);
    box.insertAdjacentHTML('beforeend', msgHtml(m, prev));
    added = true; if (!m.mine) incoming = true;
    if (m.mine) mine = true;
  }
  if (added && (stick || mine)) box.scrollTop = box.scrollHeight;
  return incoming;
}
async function loadOlder() {
  if (!S.active || !S.msgs.length) return;
  const box = $('#msgs'), before = box.scrollHeight;
  try {
    const d = await api(`api/messages.php?action=fetch&conversation_id=${S.active.id}&before_id=${S.msgs[0].id}`);
    S.hasMore = d.has_more;
    const fresh = d.messages.filter(m => !S.ids.has(m.id));
    fresh.forEach(m => S.ids.add(m.id)); S.msgs = fresh.concat(S.msgs);
    renderMessages(); box.scrollTop = box.scrollHeight - before;
  } catch (e) { toast('Gagal memuat', e.message, { error: true }); }
}
function rerenderMsg(m) {
  const el = $(`.row[data-id="${m.id}"]`); if (!el) return;
  const tmp = document.createElement('div');
  tmp.innerHTML = msgHtml(m, null);
  const row = tmp.querySelector('.row'); if (row) el.replaceWith(row);
}
function applyUpdates(list) {
  for (const u of list) {
    const m = S.msgs.find(x => x.id === u.id); if (!m) continue;
    if (u.deleted && !m.deleted) { m.deleted = true; m.body = ''; m.reply = null; m.starred = false; rerenderMsg(m); continue; }
    if (m.mine && u.status && u.status !== m.status) {
      m.status = u.status;
      const t = $(`.row[data-id="${m.id}"] .tick`);
      if (t) t.className = 'tick ' + u.status;
    }
  }
}
function renderReplyBar() {
  const b = $('#replyBar');
  if (!S.replyTo) { b.hidden = true; b.innerHTML = ''; return; }
  b.hidden = false;
  b.innerHTML = `<div class="grow"><b>Membalas ${esc(S.replyTo.mine ? 'diri sendiri' : S.replyTo.sender_name)}</b><span>${esc(S.replyTo.body)}</span></div><button class="icon neu" id="replyX" aria-label="Batal balas">✕</button>`;
}

/* ---------------- kirim ---------------- */
function autoGrow() { const t = $('#input'); t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 140) + 'px'; }
async function send() {
  const ta = $('#input'); const body = ta.value.trim();
  if (!body || !S.active || S.sending) return;
  askNotifPermission();
  S.sending = true;
  try {
    const d = await api('api/messages.php?action=send', { method: 'POST',
      body: { conversation_id: S.active.id, body, reply_to_id: S.replyTo ? S.replyTo.id : 0 } });
    ta.value = ''; autoGrow(); S.replyTo = null; renderReplyBar();
    appendMessages([d.message]); refreshList();
  } catch (e) { toast('Pesan gagal terkirim', e.message, { error: true }); }
  S.sending = false;
}
function onTyping() {
  autoGrow();
  if (!S.active || !$('#input').value) return;
  const now = Date.now();
  if (now - S.typingSent > 3000) {
    S.typingSent = now;
    api('api/messages.php?action=typing', { method: 'POST', body: { conversation_id: S.active.id } }).catch(() => {});
  }
}
let readBusy = false;
async function markRead() {
  if (!S.active || document.hidden || readBusy) return;
  readBusy = true;
  try { await api('api/messages.php?action=read', { method: 'POST', body: { conversation_id: S.active.id } }); } catch {}
  readBusy = false;
}

/* ---------------- polling ---------------- */
async function poll() {
  try {
    const d = await api('api/sync.php', { method: 'POST', body: {
      conversation_id: S.active ? S.active.id : 0, after_id: S.lastId,
      track: S.active ? S.msgs.slice(-100).map(m => m.id) : [] } });
    handleSync(d);
  } catch (e) {
    if (e.status === 401) { location.reload(); return; }
  }
  S.timer = setTimeout(poll, document.hidden ? 6000 : 2000);
}
function handleSync(d) {
  const prevSeen = S.seen;
  applyConvs(d.conversations);
  // notifikasi pesan masuk di percakapan lain (tidak mengganggu: toast singkat, tanpa suara)
  if (prevSeen) {
    for (const c of S.convs) {
      const before = prevSeen.get(c.id) || 0;
      if (c.last && c.last.id > before && !c.last.mine && !c.muted && !(S.active && S.active.id === c.id && !document.hidden)) {
        notify(c);
      }
      if (c.last) prevSeen.set(c.id, Math.max(before, c.last.id));
    }
  }
  if (S.active) {
    S.typingNames = d.typing || [];
    const incoming = appendMessages(d.new_messages || []);
    applyUpdates(d.updates || []);
    updateHeader();
    if (incoming) markRead();
  }
  if (S.view === 'chats') renderList();
}
function notify(c) {
  toast(c.name, c.last.preview, { onClick: () => openConv(c) });
  if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(c.name, { body: c.last.preview, tag: 'cc-' + c.id }); } catch {}
  }
}
function askNotifPermission() {
  if (S.permAsked || !('Notification' in window) || Notification.permission !== 'default') return;
  S.permAsked = true; try { Notification.requestPermission(); } catch {}
}

/* ---------------- menu pesan ---------------- */
function closeMenu() { $('#menu').hidden = true; }
function openMsgMenu(btn) {
  const id = Number(btn.closest('.row').dataset.id); const m = S.msgs.find(x => x.id === id); if (!m) return;
  const items = [['reply', '↩ Balas'], ['copy', '⧉ Salin'], ['forward', '↪ Teruskan'], ['star', m.starred ? '☆ Hapus bintang' : '⭐ Bintangi'], ['del-me', '🗑 Hapus untuk saya']];
  if (m.mine) items.push(['del-all', '🗑 Hapus untuk semua orang']);
  const menu = $('#menu');
  menu.innerHTML = items.map(([a, t]) => `<button data-mact="${a}" data-mid="${id}" class="${a.startsWith('del') ? 'danger' : ''}">${t}</button>`).join('');
  menu.hidden = false;
  const r = btn.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(r.bottom + 4, innerHeight - mh - 8)) + 'px';
}
async function msgAction(act, id) {
  const m = S.msgs.find(x => x.id === id); if (!m) return;
  closeMenu();
  try {
    if (act === 'reply') { S.replyTo = m; renderReplyBar(); $('#input').focus(); }
    else if (act === 'copy') { await navigator.clipboard.writeText(m.body); toast('Pesan disalin'); }
    else if (act === 'forward') openForward(m);
    else if (act === 'star') { await api('api/messages.php?action=star', { method: 'POST', body: { message_id: id, on: !m.starred } }); m.starred = !m.starred; rerenderMsg(m); }
    else if (act === 'del-me') {
      await api('api/messages.php?action=delete', { method: 'POST', body: { message_id: id, mode: 'me' } });
      S.msgs = S.msgs.filter(x => x.id !== id); S.ids.delete(id); renderMessages(); refreshList();
    } else if (act === 'del-all') {
      if (!confirm('Hapus pesan ini untuk semua orang?')) return;
      await api('api/messages.php?action=delete', { method: 'POST', body: { message_id: id, mode: 'all' } });
      m.deleted = true; m.body = ''; m.reply = null; rerenderMsg(m); refreshList();
    }
  } catch (e) { toast('Gagal', e.message, { error: true }); }
}
function openForward(m) {
  const sel = new Set(); const modal = $('#modal');
  const list = S.convs.map(c => `<div class="item" data-fwd="${c.id}">${avatar(c.name, c.other_id || c.id, false)}<div class="grow"><strong>${esc(c.name)}</strong></div></div>`).join('')
    || '<div class="muted pad">Belum ada percakapan tujuan.</div>';
  modal.innerHTML = `<div class="box"><h3>Teruskan pesan</h3><div class="scroll">${list}</div>
    <div class="acts"><button class="btn" id="fwdCancel">Batal</button><button class="btn primary" id="fwdSend">Kirim</button></div></div>`;
  modal.hidden = false;
  modal.onclick = async e => {
    const it = e.target.closest('[data-fwd]');
    if (it) { const id = Number(it.dataset.fwd); sel.has(id) ? sel.delete(id) : sel.add(id); it.classList.toggle('sel'); return; }
    if (e.target.id === 'fwdCancel' || e.target === modal) { modal.hidden = true; return; }
    if (e.target.id === 'fwdSend') {
      if (!sel.size) { toast('Pilih percakapan tujuan', '', { error: true }); return; }
      try {
        await api('api/messages.php?action=forward', { method: 'POST', body: { message_id: m.id, conversation_ids: [...sel] } });
        modal.hidden = true; toast('Pesan diteruskan'); refreshList();
      } catch (err) { toast('Gagal meneruskan', err.message, { error: true }); }
    }
  };
}
async function deleteChat() {
  if (!S.active || !confirm('Hapus obrolan ini dari daftar? Riwayat lama disembunyikan untukmu saja.')) return;
  try {
    await api('api/conversations.php?action=delete_chat', { method: 'POST', body: { conversation_id: S.active.id } });
    closeConv(); refreshList();
  } catch (e) { toast('Gagal', e.message, { error: true }); }
}

/* ---------------- emoji ---------------- */
const EMOJI = '😀 😃 😄 😁 😆 😅 😂 🤣 🙂 😉 😊 😇 🥰 😍 🤩 😘 😋 😜 🤪 🤔 🤗 🤭 😎 🥳 😏 😒 🙄 😔 😢 😭 😤 😡 🥺 😱 😴 🤒 🤧 👍 👎 👏 🙌 🙏 💪 🤝 👋 ✌️ 🤞 👌 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 ✨ 🔥 🎉 🎮 🕹️ 🏆 ⭐ 🌟 💯 ✅ ❌ 🍕 🍔 🍟 🍜 ☕ 🍰 🎵 📱 💻 🚀 🌈 ☀️ 🌙 🐱 🐶 🦊 🐼'.split(' ');
function buildEmoji() {
  $('#emoji').innerHTML = EMOJI.map(e => `<button type="button" data-emo="${e}">${e}</button>`).join('');
}
function insertEmoji(e) {
  const t = $('#input'); const s = t.selectionStart ?? t.value.length, en = t.selectionEnd ?? s;
  t.value = t.value.slice(0, s) + e + t.value.slice(en); t.focus(); t.setSelectionRange(s + e.length, s + e.length); autoGrow();
}

/* ---------------- event ---------------- */
function bind() {
  document.querySelectorAll('.seg button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  $('#authForm').addEventListener('submit', submitAuth);
  $('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  $('#search').addEventListener('input', onSearch);
  document.querySelectorAll('.nav button').forEach(b => b.onclick = () => setView(b.dataset.view));
  $('#backBtn').onclick = closeConv;
  $('#chatMenuBtn').onclick = deleteChat;
  $('#sendBtn').onclick = send;
  $('#input').addEventListener('input', onTyping);
  $('#input').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
  $('#emojiBtn').onclick = () => { $('#emoji').hidden = !$('#emoji').hidden; };
  $('#emoji').onclick = e => { const b = e.target.closest('[data-emo]'); if (b) insertEmoji(b.dataset.emo); };

  $('#list').addEventListener('click', e => {
    const c = e.target.closest('[data-conv]'); if (c) { const conv = S.convs.find(x => x.id === Number(c.dataset.conv)); conv && openConv(conv); return; }
    const u = e.target.closest('[data-user]'); if (u) { openDirect(u.dataset.user); return; }
    const s = e.target.closest('[data-star-conv]');
    if (s) { const conv = S.convs.find(x => x.id === Number(s.dataset.starConv)); if (conv) { setView('chats'); openConv(conv); } return; }
    const id = e.target.id;
    if (id === 'pSave') saveProfile(); else if (id === 'pPass') changePass(); else if (id === 'pLogout') logout();
  });
  $('#msgs').addEventListener('click', e => {
    if (e.target.id === 'olderBtn') { loadOlder(); return; }
    const mb = e.target.closest('[data-act="menu"]'); if (mb) { e.stopPropagation(); openMsgMenu(mb); return; }
    const q = e.target.closest('[data-goto]');
    if (q) { const row = $(`.row[data-id="${q.dataset.goto}"]`); if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1200); } }
  });
  $('#menu').addEventListener('click', e => { const b = e.target.closest('[data-mact]'); if (b) msgAction(b.dataset.mact, Number(b.dataset.mid)); });
  $('#replyBar').addEventListener('click', e => { if (e.target.closest('#replyX')) { S.replyTo = null; renderReplyBar(); } });
  document.addEventListener('click', e => { if (!e.target.closest('#menu') && !e.target.closest('[data-act="menu"]')) closeMenu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); $('#modal').hidden = true; } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { markRead(); clearTimeout(S.timer); if (S.me) poll(); } });
}

/* ---------------- boot ---------------- */
(async function boot() {
  initTheme(); buildEmoji(); bind(); setMode('login');
  try {
    const d = await api('api/auth.php?action=me');
    S.csrf = d.csrf;
    if (d.auth) { S.me = d.me; startApp(); } else { $('#auth').hidden = false; }
  } catch (e) {
    $('#auth').hidden = false; $('#authErr').textContent = e.message;
  }
})();
})();
