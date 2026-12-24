/* INFIRO Play Store: menggantikan APPS.store.run (os.js tidak diubah). Katalog, upload HTML/PHP, update, ulasan, Developer Center (Admin DB). */
(() => {
  const G = window.GT;
  if (!G) {
    console.error("INFIRO Play Store: jembatan GT dari os.js tidak ditemukan");
    return;
  }
  const {
    APPS,
    api,
    $,
    esc,
    toast,
    safe,
    net,
    artFor,
    GENRES,
    postForm,
    open,
  } = G;
  const S = {
    games: [],
    admin: false,
    tab: "all",
    q: "",
    timer: null,
    ping: null,
    dash: null,
  };
  const ICO = {
    db: '<svg class="ip-db" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="28" height="28"><path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0zM12 9v4M12 17h.01"/></svg>',
  };
  const T = (s) => {
    try {
      return new Date(String(s).replace(" ", "T") + "Z").toLocaleString(
        "id-ID",
        { dateStyle: "medium", timeStyle: "short" },
      );
    } catch (e) {
      return s;
    }
  };
  const MB = (b) => (b / 1048576).toFixed(b > 1048576 * 10 ? 0 : 1) + " MB";
  const stars = (v) => {
    v = Math.round(+v || 0);
    return "★".repeat(v) + "☆".repeat(5 - v);
  };
  const find = (s) => S.games.find((g) => g.slug === s);
  const ico = (g) => `<span class="ip-ico">${artFor(g)}</span>`;
  const badge = (g) =>
    `<i class="ip-b ${g.app_type}">${g.app_type === "php" ? "PHP" : g.kind === "upload" ? "HTML" : "Bawaan"}</i>`;
  const rate = (g) =>
    g.rating
      ? `<span class="ip-r">★ ${(+g.rating).toFixed(1)} <small>(${g.rating_count})</small></span>`
      : '<span class="ip-r mut">Belum ada rating</span>';
  const tbl = (c, r) =>
    `<div class="ip-tw"><table><thead><tr>${c.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${r.map((x) => `<tr>${x.map((v) => `<td>${v === null ? '<i class="mut">NULL</i>' : esc(v)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${c.length || 1}" class="mut">Kosong</td></tr>`}</tbody></table></div>`;
  const stop = () => {
    clearInterval(S.timer);
    S.timer = null;
  };
  const root = (h) => {
    const el = $("#wb");
    el.innerHTML = `<div class="ip">${h}</div>`;
    return el;
  };
  async function load() {
    const r = await api("store");
    S.games = r.games;
    S.admin = r.admin;
  }
  const fresh = async () => {
    await load();
    document.querySelectorAll("[data-ipapp]").forEach((x) => x.remove());
  };

  async function run(el) {
    stop();
    clearInterval(S.ping);
    if (!net()) {
      el.innerHTML =
        '<div class="ip"><div class="ip-off"><h3>Play Store offline</h3><p>Aktifkan Wi-Fi untuk membuka INFIRO Play Store.</p></div></div>';
      return;
    }
    await load();
    el.onclick = safe(click);
    if (S.auto) {
      await autoLaunch();
    } else home0();
    el.oninput = (e) => {
      if (e.target.id === "ipq") {
        S.q = e.target.value;
        $("#ipgrid").innerHTML = grid();
      }
    };
  }
  APPS.store.run = run;

  function home0() {
    const up = S.games.filter((g) => g.outdated);
    root(`<div class="ip-head"><b class="ip-logo">INFIRO <span>Play Store</span></b><input id="ipq" placeholder="Cari aplikasi atau game…" value="${esc(S.q)}"><button class="ip-btn pri" data-a="upform">＋ Unggah</button></div>
  <div class="ip-chips">${[
    ["all", "Semua"],
    ["php", "Aplikasi PHP"],
    ["html", "Game HTML"],
    ["mine", "Terpasang"],
    ["dev", "Milik Saya"],
  ]
    .map(
      ([k, l]) =>
        `<button class="${S.tab === k ? "on" : ""}" data-tab="${k}">${l}</button>`,
    )
    .join("")}</div>
  ${up.length ? `<div class="ip-alert">${ICO.warn}<div><b>${up.length} aplikasi perlu diperbarui</b><br>${up.map((g) => `<a data-d="${esc(g.slug)}">${esc(g.name)}</a>`).join(", ")}</div></div>` : ""}
  <div class="ip-grid" id="ipgrid">${grid()}</div>`);
  }
  function grid() {
    const q = S.q.toLowerCase(),
      t = S.tab;
    const L = S.games.filter(
      (g) =>
        (!q ||
          g.name.toLowerCase().includes(q) ||
          g.genre.toLowerCase().includes(q)) &&
        (t === "all" ||
          (t === "php" && g.app_type === "php") ||
          (t === "html" && g.app_type === "html") ||
          (t === "mine" && g.installed > 0) ||
          (t === "dev" && g.mine > 0)),
    );
    return (
      L.map(
        (g) =>
          `<button class="ip-card" data-d="${esc(g.slug)}">${ico(g)}<b>${esc(g.name)}</b><small>${esc(g.genre)} · v${esc(g.version)}</small>${rate(g)}<div>${badge(g)}${g.outdated > 0 ? '<i class="ip-b bad">Usang</i>' : ""}${g.approval !== "approved" ? `<i class="ip-b wait">${g.approval === "pending" ? "Menunggu admin" : "Ditolak"}</i>` : ""}</div></button>`,
      ).join("") || '<p class="mut">Tidak ada aplikasi.</p>'
    );
  }

  async function detail(slug) {
    stop();
    const g = find(slug);
    if (!g) return home0();
    let rv = { summary: { average: 0, count: 0, dist: {} }, reviews: [] };
    try {
      rv = await api(`store/${encodeURIComponent(slug)}/reviews`);
    } catch (e) {}
    const inst = g.installed > 0,
      out = g.outdated > 0,
      ok = g.approval === "approved",
      mine = g.mine > 0,
      my = rv.reviews.find((r) => r.mine > 0);
    const act = !ok
      ? '<button class="ip-btn" disabled>Belum tayang</button>'
      : !inst
        ? `<button class="ip-btn pri" data-a="install" data-s="${esc(slug)}">Install</button>`
        : out
          ? `<button class="ip-btn bad" data-a="sync" data-s="${esc(slug)}">Update ke v${esc(g.version)}</button><button class="ip-btn ghost" data-a="uninstall" data-s="${esc(slug)}">Copot</button>`
          : `<button class="ip-btn ok" data-a="open" data-s="${esc(slug)}">Buka</button><button class="ip-btn ghost" data-a="uninstall" data-s="${esc(slug)}">Copot</button>`;
    root(`<button class="ip-back" data-a="back">← Kembali</button>
  <div class="ip-det">${ico(g)}<div class="ip-dt"><h2>${esc(g.name)} ${badge(g)}</h2><p class="mut">${esc(g.dev)} · ${esc(g.genre)} · v${esc(g.version)} · ${MB(+g.size_bytes || 0)}</p>${rate(g)} <span class="mut">· ${g.installs} install</span><div class="ip-acts">${act}
  ${mine && g.app_type === "php" ? `<button class="ip-btn db" data-a="dev" data-s="${esc(slug)}" title="Admin Database (khusus developer)">${ICO.db} DB</button>` : ""}
  ${mine && ok ? `<button class="ip-btn" data-a="relform" data-s="${esc(slug)}">Update Aplikasi</button>` : ""}${mine ? `<button class="ip-btn ghost" data-a="del" data-s="${esc(slug)}">Hapus</button>` : ""}</div></div></div>
  ${out ? `<div class="ip-alert red">${ICO.warn}<div><b>Versi Anda telah usang</b><br>Mohon update <b>${esc(g.name)}</b> terlebih dahulu sebelum membuka aplikasi.</div></div>` : ""}
  ${(S.admin && g.approval !== "approved") || (S.admin && g.app_type === "php") ? `<div class="ip-adm"><b>Admin:</b> ${g.approval === "pending" ? "Aplikasi menunggu persetujuan." : "Tinjau pembaruan/aplikasi."} <button class="ip-btn ok" data-a="approve" data-s="${esc(slug)}">Setujui</button> <button class="ip-btn bad" data-a="reject" data-s="${esc(slug)}">Tolak</button></div>` : ""}
  <p>${esc(g.description) || '<span class="mut">Tidak ada deskripsi.</span>'}</p>
  <h3>Rating & Ulasan</h3><div class="ip-sum"><b>${rv.summary.count ? (+rv.summary.average).toFixed(1) : "–"}</b><span class="ip-st">${stars(rv.summary.average)}</span><small class="mut">${rv.summary.count} ulasan</small></div>
  ${inst && !mine && ok ? `<div class="ip-rf"><div class="ip-pick" id="iprp" data-v="${my ? my.rating : 0}">${[1, 2, 3, 4, 5].map((n) => `<button data-star="${n}" class="${my && my.rating >= n ? "on" : ""}">★</button>`).join("")}</div><textarea id="ipct" maxlength="500" placeholder="Tulis komentar…">${my ? esc(my.comment) : ""}</textarea><button class="ip-btn pri" data-a="rev" data-s="${esc(slug)}">${my ? "Perbarui" : "Kirim"} ulasan</button>${my ? `<button class="ip-btn ghost" data-a="revdel" data-s="${esc(slug)}">Hapus ulasan</button>` : ""}</div>` : !inst && !mine ? '<p class="mut">Pasang aplikasi untuk memberi rating & komentar.</p>' : ""}
  <div class="ip-rl">${rv.reviews.map((r) => `<div class="ip-rv"><b>${esc(r.name)}</b> <span class="ip-st">${stars(r.rating)}</span> <small class="mut">${T(r.updated_at)}</small><p>${esc(r.comment)}</p></div>`).join("") || '<p class="mut">Belum ada ulasan.</p>'}</div>`);
  }

  async function doInstall(slug) {
    const b = $(".ip-acts");
    b.innerHTML = '<div class="ip-prog"><i></i></div><small>Mengunduh…</small>';
    const bar = $(".ip-prog i");
    await new Promise((r) => {
      let p = 0;
      const t = setInterval(() => {
        p += 12;
        bar.style.width = Math.min(p, 100) + "%";
        if (p >= 100) {
          clearInterval(t);
          r();
        }
      }, 90);
    });
    await api(`store/${encodeURIComponent(slug)}/install`, "POST");
    await fresh();
    toast("Terpasang");
    detail(slug);
  }
  async function openApp(g) {
    if (g.app_type !== "php") {
      G.playLater(g.slug);
      open("games");
      return;
    }
    const r = await api(`store/${encodeURIComponent(g.slug)}/launch`, "POST");
    root(
      `<div class="ip-bar"><button class="ip-back" data-a="stopapp" data-s="${esc(g.slug)}">← Play Store</button><b>${esc(r.name)}</b></div><iframe id="ipf" class="ip-fr" title="${esc(r.name)}" sandbox="allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock${r.compat ? " allow-same-origin" : ""}" src="${esc(r.url)}"></iframe>`,
    );
    clearInterval(S.ping);
    S.ping = setInterval(() => {
      if (!$("#ipf")) return clearInterval(S.ping);
      api(`store/${encodeURIComponent(g.slug)}/ping`, "POST", {
        sid: r.sid,
      }).catch(() => {});
    }, 20000);
  }

  // ---------------- form
  const field = (id, l, t = "text", x = "") =>
    `<label>${l}<input id="${id}" type="${t}" ${x}></label>`;
  function upForm() {
    root(`<button class="ip-back" data-a="back">← Kembali</button><h2>Unggah ke INFIRO Play Store</h2><div class="ip-form" id="ipform">
  <fieldset class="ip-ver"><legend>Verifikasi jenis aplikasi</legend><label><input type="radio" name="ipt" value="html" checked> Dibuat dari <b>HTML</b> (1 file .html)</label><label><input type="radio" name="ipt" value="php"> Dibuat dari <b>PHP + MySQL</b> (ZIP project)</label></fieldset>
  ${field("ipn", "Nama aplikasi", "text", 'maxlength="40"')}${field("ipv", "Versi", "text", 'value="1.0.0" maxlength="10"')}
  <label>Genre<select id="ipg">${GENRES.map((x) => `<option>${x}</option>`).join("")}</select></label><label>Deskripsi<textarea id="ipd" maxlength="200"></textarea></label>
  <label><span id="ipfl">File game (.html, maks 5 MB)</span><input id="ipfile" type="file" accept=".html,.htm"></label><label>Sampul (opsional, PNG/JPG/WEBP ≤ 1 MB)<input id="ipc" type="file" accept="image/png,image/jpeg,image/webp"></label>
  <div id="ipphp" hidden><div class="ip-note">${ICO.db} <b>Akun Admin DB</b> (khusus aplikasi ini). Hanya Anda yang bisa membuka dashboard & database aplikasi ini. Untuk aplikasi lain buat akun baru lagi.</div>
  ${field("ipdu", "Username Admin DB", "text", 'maxlength="30" autocomplete="off"')}${field("ipdp", "Password Admin DB (min. 8)", "password", 'autocomplete="new-password"')}${field("ipdp2", "Ulangi password", "password", 'autocomplete="new-password"')}
  <p class="mut">ZIP harus punya <code>index.php</code>. Koneksi database: pakai konstanta <code>INFIRO_DB_HOST / _NAME / _USER / _PASS</code> (atau <code>mysqli_connect()</code> tanpa argumen). Sertakan <code>database.sql</code> untuk membuat tabel otomatis. File tersembunyi seperti <code>.htaccess</code>, <code>.env</code>, dan folder <code>.git</code> diabaikan otomatis (server membuat pembatasnya sendiri). Kode PHP ditinjau admin sebelum tayang.</p></div>
  <button class="ip-btn pri" data-a="upsend">Unggah</button></div>`);
    $("#ipform").onchange = (e) => {
      if (e.target.name === "ipt") {
        const p = e.target.value === "php";
        $("#ipphp").hidden = !p;
        $("#ipfl").textContent = p
          ? "File project (.zip, maks 20 MB)"
          : "File game (.html, maks 5 MB)";
        $("#ipfile").accept = p ? ".zip" : ".html,.htm";
      }
    };
  }
  async function send(path, fd, btn) {
    btn.disabled = true;
    try {
      await postForm(path, fd);
    } finally {
      btn.disabled = false;
    }
  }
  async function doUpload(btn) {
    const t = document.querySelector("[name=ipt]:checked").value,
      f = $("#ipfile").files[0],
      fd = new FormData();
    if (!$("#ipn").value.trim()) throw new Error("Nama aplikasi wajib diisi");
    if (!f)
      throw new Error(
        t === "php" ? "Pilih file ZIP project" : "Pilih file .html",
      );
    fd.append("app_type", t);
    fd.append("name", $("#ipn").value.trim());
    fd.append("version", $("#ipv").value.trim());
    fd.append("genre", $("#ipg").value);
    fd.append("description", $("#ipd").value);
    fd.append("game", f);
    const c = $("#ipc").files[0];
    if (c) fd.append("cover", c);
    if (t === "php") {
      fd.append("dev_user", $("#ipdu").value.trim());
      fd.append("dev_pass", $("#ipdp").value);
      fd.append("dev_pass2", $("#ipdp2").value);
    }
    await send("store/upload", fd, btn);
    await fresh();
    S.tab = "dev";
    toast(
      t === "php" ? "Diunggah. Menunggu persetujuan admin." : "Game diunggah",
    );
    home0();
  }
  function relForm(g) {
    const php = g.app_type === "php";
    root(`<button class="ip-back" data-a="d" data-s="${esc(g.slug)}">← Kembali</button><h2>Update ${esc(g.name)}</h2><p class="mut">Versi sekarang: v${esc(g.version)}. Data & database pengguna tidak dihapus${php ? " (folder uploads/ dan data/ dipertahankan). Sertakan update.sql di ZIP bila perlu mengubah tabel" : ""}.</p>
  <div class="ip-form">${field("ipv", "Versi baru", "text", 'maxlength="10"')}<label>Catatan rilis<textarea id="ipn2" maxlength="300"></textarea></label><label>${php ? "ZIP versi baru" : "File .html versi baru"}<input id="ipfile" type="file" accept="${php ? ".zip" : ".html,.htm"}"></label><button class="ip-btn pri" data-a="relsend" data-s="${esc(g.slug)}">Update Game / Aplikasi</button></div>`);
  }
  async function doRelease(slug, btn) {
    const f = $("#ipfile").files[0];
    if (!f) throw new Error("Pilih file update");
    const fd = new FormData();
    fd.append("version", $("#ipv").value.trim());
    fd.append("notes", $("#ipn2").value);
    fd.append("game", f);
    const r = await postForm(`store/${encodeURIComponent(slug)}/release`, fd);
    await fresh();
    toast(
      r && r.status === "pending"
        ? "Update terkirim, menunggu persetujuan admin"
        : "Update dirilis. Pengguna akan diminta memperbarui.",
    );
    detail(slug);
  }

  // ---------------- Developer Center / Admin DB
  function devLogin(g) {
    root(
      `<button class="ip-back" data-a="d" data-s="${esc(g.slug)}">← Kembali</button><div class="ip-login">${ICO.db}<h2>Admin DB — ${esc(g.name)}</h2><p class="mut">Masukkan akun Admin DB yang Anda buat saat mengunggah aplikasi ini.</p>${field("ldu", "Username", "text", 'autocomplete="off"')}${field("ldp", "Password", "password", 'autocomplete="off"')}<button class="ip-btn pri" data-a="devgo" data-s="${esc(g.slug)}">Masuk</button></div>`,
    );
  }
  async function devOpen(slug) {
    const st = await api(`store/${encodeURIComponent(slug)}/dev/status`);
    if (!st.auth) return devLogin(find(slug));
    S.dash = { slug, tab: "sum", table: null };
    dash();
  }
  const P = (s) => `store/${encodeURIComponent(S.dash.slug)}/dev/${s}`;
  async function dash() {
    const d = S.dash;
    stop();
    const g = find(d.slug);
    root(`<div class="ip-bar"><button class="ip-back" data-a="d" data-s="${esc(d.slug)}">← Kembali</button><b>${ICO.db} Developer Center — ${esc(g.name)}</b><span class="ip-live"><i></i>LIVE</span><button class="ip-btn ghost" data-a="devout">Keluar</button></div>
  <div class="ip-chips">${[
    ["sum", "Ringkasan"],
    ["db", "Database"],
    ["rev", "Ulasan"],
    ["ver", "Versi"],
    ["bk", "Backup"],
    ["ck", "Cek koneksi"],
  ]
    .map(
      ([k, l]) =>
        `<button class="${d.tab === k ? "on" : ""}" data-dt="${k}">${l}</button>`,
    )
    .join("")}</div><div id="ipdash"></div>`);
    await dtab();
    if (!["db", "bk", "ck"].includes(d.tab))
      S.timer = setInterval(() => {
        if (!$("#ipdash")) return stop();
        dtab().catch((e) => {
          stop();
          toast(e.message, 1);
        });
      }, 5000);
  }
  async function dtab() {
    const d = S.dash,
      el = $("#ipdash");
    if (!el) return;
    if (d.tab === "db") return dbTab(el);
    if (d.tab === "bk") return bkTab(el);
    if (d.tab === "ck") {
      el.innerHTML =
        '<p class="mut">Memeriksa database aplikasi, menjalankan halaman utamanya, dan mencari pengaturan koneksi yang ditulis langsung di kode.</p><button class="ip-btn pri" data-a="ckrun">Jalankan cek</button><div id="ipck"></div>';
      return;
    }
    const o = await api(P("overview"));
    if (!$("#ipdash")) return;
    const l = o.live,
      q = o.storage,
      pct = Math.min(100, Math.round((q.used / q.quota) * 100));
    if (d.tab === "sum")
      el.innerHTML = `<div class="ip-stats">${[
        ["Aktif sekarang", l.active_now, "live"],
        ["Pengguna hari ini", l.today],
        ["Total install", l.installs],
        ["Perlu update", l.outdated, l.outdated ? "bad" : ""],
        ["Rating", o.rating.count ? o.rating.average + " ★" : "–"],
        ["Total dibuka", l.opens_total],
      ]
        .map(
          ([k, v, c]) =>
            `<div class="ip-stat ${c || ""}"><small>${k}</small><b>${v}</b></div>`,
        )
        .join("")}</div>
  <div class="ip-two"><div class="ip-box"><h4>Aplikasi</h4><p>Versi <b>${esc(o.app.version)}</b> · status <b>${esc(o.app.approval)}</b></p><p>URL: <code>${esc(o.app.url)}</code></p><h4>Database</h4><p><code>${esc(o.db.name)}</code> · ${o.db.tables} tabel · ${MB(o.db.size)}</p><h4>Penyimpanan</h4><div class="ip-prog"><i style="width:${pct}%"></i></div><small>${MB(q.used)} / ${MB(q.quota)}</small></div>
  <div class="ip-box"><h4>Siapa yang membuka aplikasi</h4>${tbl(
    ["Pengguna", "Mulai", "Terakhir aktif", ""],
    o.sessions.map((s) => [
      s.name + " (@" + s.username + ")",
      T(s.started_at),
      T(s.last_seen),
      s.active > 0 ? "● online" : "",
    ]),
  )}</div></div>`;
    else if (d.tab === "rev")
      el.innerHTML = `<div class="ip-sum"><b>${o.rating.count ? o.rating.average : "–"}</b><span class="ip-st">${stars(o.rating.average)}</span><small class="mut">${o.rating.count} ulasan</small></div>${o.reviews.map((r) => `<div class="ip-rv"><b>${esc(r.name)}</b> <span class="ip-st">${stars(r.rating)}</span> <small class="mut">${T(r.updated_at)}</small><p>${esc(r.comment)}</p></div>`).join("") || '<p class="mut">Belum ada ulasan.</p>'}`;
    else
      el.innerHTML = tbl(
        ["Versi", "Status", "Catatan", "Tanggal"],
        o.versions.map((v) => [v.version, v.status, v.notes, T(v.created_at)]),
      );
  }
  async function dbTab(el) {
    const d = S.dash;
    if (d.table) {
      const r = await api(
        P(`rows?table=${encodeURIComponent(d.table)}&page=${d.page || 1}`),
      );
      el.innerHTML = `<button class="ip-back" data-a="tbl0">← Semua tabel</button><h4>${esc(d.table)} <small class="mut">${r.total} baris</small></h4>${tbl(r.columns, r.rows)}<div class="ip-pg"><button class="ip-btn ghost" data-a="pg" data-n="-1" ${r.page <= 1 ? "disabled" : ""}>‹</button> Hal ${r.page} <button class="ip-btn ghost" data-a="pg" data-n="1" ${r.page * r.per >= r.total ? "disabled" : ""}>›</button></div>`;
      return;
    }
    const t = await api(P("tables"));
    el.innerHTML = `<h4>Tabel (${t.tables.length})</h4>${t.tables.map((x) => `<button class="ip-tb" data-tbl="${esc(x.name)}">${ICO.db}<b>${esc(x.name)}</b><small>~${x.approx} baris · ${x.kb} KB</small></button>`).join("") || '<p class="mut">Belum ada tabel.</p>'}
  <h4>Konsol SQL</h4><p class="mut">Satu perintah per eksekusi, hanya pada database aplikasi ini.</p><textarea id="ipsql" rows="3" placeholder="SELECT * FROM nama_tabel LIMIT 20"></textarea><button class="ip-btn pri" data-a="sql">Jalankan</button><div id="ipsqr"></div>`;
  }
  async function bkTab(el) {
    const r = await api(P("backups")),
      base = `api/index.php/${P("download")}`;
    el.innerHTML = `<p class="mut">Backup berisi kode + isi database. Backup otomatis dibuat sebelum setiap update (5 terakhir disimpan). Memulihkan akan mengganti kode dan database sekarang.</p><button class="ip-btn pri" data-a="bkmk">Buat backup sekarang</button>
  ${r.backups.map((b) => `<div class="ip-tb"><b>${T(b.at)}</b><small>${esc(b.why)} · ${MB(b.size)}</small><a class="ip-btn ghost" href="${base}?file=${encodeURIComponent(b.file)}" target="_blank" rel="noopener">Unduh</a><button class="ip-btn bad" data-a="restore" data-f="${esc(b.file)}">Pulihkan</button></div>`).join("") || '<p class="mut">Belum ada backup.</p>'}`;
  }
  async function runCheck() {
    const box = $("#ipck");
    box.innerHTML = '<p class="mut">Memeriksa…</p>';
    const r = await api(P("check")),
      h = r.http;
    box.innerHTML = `<div class="ip-box"><h4>Database aplikasi</h4><p>${r.db.ok ? `✔ Terhubung ke <code>${esc(r.db.name)}</code> (${r.db.tables} tabel)` : `✖ Gagal: ${esc(r.db.error)}`}</p>${r.db.ok && r.db.tables === 0 ? '<p class="ip-alert red">Database aplikasi KOSONG (tidak ada tabel). Login/register pasti gagal. Letakkan <code>database.sql</code> di folder utama ZIP lalu Update Aplikasi, atau jalankan CREATE TABLE lewat tab Database.</p>' : ""}
  <h4>Halaman utama aplikasi</h4><p>${h.error ? "✖ " + esc(h.error) : `Status HTTP <b>${h.status}</b> ${h.errors.length ? "" : "— tidak ada error PHP terdeteksi"}`}</p>${h.errors.map((e) => `<p class="ip-alert red">${esc(e)}</p>`).join("")}
  ${r.log.length ? `<h4>Error PHP terakhir dari aplikasi</h4>${r.log.map((e) => `<p class="ip-alert red">${esc(e)}</p>`).join("")}` : ""}
  <h4>Pengaturan koneksi yang ditulis langsung di kode (${r.findings.length})</h4>${
    r.findings.length
      ? tbl(
          ["File", "Baris", "Kode"],
          r.findings.map((f) => [f.file, f.line, f.text]),
        )
      : '<p class="mut">Tidak ada.</p>'
  }
  <p class="mut">Jika koneksi memakai <code>root</code>, nama database sendiri, atau <code>define('DB_...')</code>, ganti dengan konstanta server:</p><pre class="ip-pre">${esc(r.snippet)}</pre></div>`;
  }
  async function runSql() {
    const r = await api(P("sql"), "POST", { sql: $("#ipsql").value });
    $("#ipsqr").innerHTML =
      r.kind === "rows"
        ? tbl(r.columns, r.rows) +
          (r.truncated ? '<small class="mut">Dibatasi 200 baris</small>' : "")
        : `<p>OK, ${r.affected} baris terpengaruh.</p>`;
  }

  // ---------------- klik
  async function click(e) {
    const t = e.target.closest("button,a,[data-d]");
    if (!t) return;
    const d = t.dataset,
      s = d.s;
    if (d.tab) {
      S.tab = d.tab;
      return home0();
    }
    if (d.dt) {
      S.dash.tab = d.dt;
      return dash();
    }
    if (d.star) {
      const p = $("#iprp");
      p.dataset.v = d.star;
      [...p.children].forEach((b, i) => b.classList.toggle("on", i < +d.star));
      return;
    }
    if (d.tbl) {
      S.dash.table = d.tbl;
      S.dash.page = 1;
      return dtab();
    }
    if (d.d && !d.a) return detail(d.d);
    switch (d.a) {
      case "back":
        stop();
        clearInterval(S.ping);
        await fresh();
        return home0();
      case "d":
        await fresh();
        return detail(s);
      case "upform":
        return upForm();
      case "upsend":
        return doUpload(t);
      case "install":
        return doInstall(s);
      case "sync":
        await api(`store/${encodeURIComponent(s)}/sync`, "POST");
        await fresh();
        toast("Aplikasi diperbarui");
        return detail(s);
      case "uninstall":
        if (
          !confirm("Copot aplikasi ini? Data akun di aplikasi tetap tersimpan.")
        )
          return;
        await api(`store/${encodeURIComponent(s)}/install`, "DELETE");
        await fresh();
        toast("Dicopot");
        return detail(s);
      case "open":
        return openApp(find(s));
      case "stopapp":
        clearInterval(S.ping);
        await fresh();
        return detail(s);
      case "rev": {
        const v = +$("#iprp").dataset.v;
        if (!v) throw new Error("Pilih bintang dulu");
        await api(`store/${encodeURIComponent(s)}/reviews`, "POST", {
          rating: v,
          comment: $("#ipct").value,
        });
        await fresh();
        toast("Ulasan tersimpan");
        return detail(s);
      }
      case "revdel":
        await api(`store/${encodeURIComponent(s)}/reviews`, "DELETE");
        await fresh();
        return detail(s);
      case "relform":
        return relForm(find(s));
      case "relsend":
        return doRelease(s, t);
      case "approve":
      case "reject": {
        const rv0 = await api(`store/${encodeURIComponent(s)}/review`, "POST", {
          decision: d.a,
        });
        await fresh();
        toast(rv0.warning || (d.a === "approve" ? "Disetujui" : "Ditolak"));
        return detail(s);
      }
      case "del": {
        const g = find(s);
        if (g.app_type === "php") {
          const pw = prompt(
            "HAPUS TOTAL aplikasi, kode, dan DATABASE-nya. Ketik password Admin DB untuk konfirmasi:",
          );
          if (!pw) return;
          await api(`store/${encodeURIComponent(s)}`, "DELETE", {
            password: pw,
          });
        } else {
          if (
            !confirm(
              "Hapus game ini dari Play Store? Semua pengguna akan kehilangannya.",
            )
          )
            return;
          await api(`store/${encodeURIComponent(s)}`, "DELETE");
        }
        await fresh();
        toast("Dihapus");
        return home0();
      }
      case "dev":
        return devOpen(s);
      case "devgo": {
        await api(`store/${encodeURIComponent(s)}/dev/login`, "POST", {
          username: $("#ldu").value,
          password: $("#ldp").value,
        });
        return devOpen(s);
      }
      case "devout":
        await api(P("logout"), "POST");
        stop();
        return detail(S.dash.slug);
      case "tbl0":
        S.dash.table = null;
        return dtab();
      case "pg":
        S.dash.page = Math.max(1, (S.dash.page || 1) + +d.n);
        return dtab();
      case "sql":
        return runSql();
      case "ckrun":
        return runCheck();
      case "bkmk":
        await api(P("backup"), "POST");
        toast("Backup dibuat");
        return dtab();
      case "restore":
        if (
          !confirm(
            "Pulihkan dari backup ini? Kode DAN database saat ini akan diganti (backup otomatis dibuat dulu).",
          )
        )
          return;
        await api(P("restore"), "POST", { file: d.f });
        toast("Berhasil dipulihkan");
        return dtab();
    }
  }
  // ikon aplikasi terpasang di launcher (home). os.js tidak diubah: ikon ditambahkan setelah grid dirender.
  let lc = 0,
    lbusy = false;
  const launchers = async () => {
    const box = document.querySelector("#icons");
    if (!box || lbusy || box.querySelector("[data-ipapp]") || !G.user()) return;
    lbusy = true;
    try {
      if (Date.now() - lc > 30000 || !S.games.length) {
        await load();
        lc = Date.now();
      }
      S.games
        .filter(
          (g) =>
            g.app_type === "php" &&
            g.installed > 0 &&
            g.approval === "approved",
        )
        .forEach((g) =>
          box.insertAdjacentHTML(
            "beforeend",
            `<button class="app" data-ipapp="${esc(g.slug)}"><i class="ip-lic">${artFor(g)}${g.outdated > 0 ? '<u class="ip-dot"></u>' : ""}</i>${esc(g.name)}</button>`,
          ),
        );
    } catch (e) {}
    lbusy = false;
  };
  const ib = document.querySelector("#icons");
  if (ib) {
    new MutationObserver(() => {
      clearTimeout(launchers.t);
      launchers.t = setTimeout(launchers, 250);
    }).observe(ib, { childList: true });
    ib.addEventListener(
      "click",
      (e) => {
        const b = e.target.closest("[data-ipapp]");
        if (!b) return;
        e.stopImmediatePropagation();
        S.auto = b.dataset.ipapp;
        open("store");
      },
      true,
    );
    setTimeout(launchers, 800);
  }
  async function autoLaunch() {
    const g = find(S.auto);
    S.auto = null;
    if (!g) return;
    if (g.outdated > 0) return detail(g.slug);
    try {
      await openApp(g);
    } catch (e) {
      toast(e.message, 1);
      detail(g.slug);
    }
  }
  // game HTML usang meminta pembaruan dari dalam iframe -> buka detail di Play Store
  addEventListener("message", async (e) => {
    if (
      e.data &&
      e.data.type === "infiro:update" &&
      typeof e.data.slug === "string"
    ) {
      open("store");
      await new Promise((r) => setTimeout(r, 400));
      if (find(e.data.slug)) detail(e.data.slug);
    }
  });
})();
