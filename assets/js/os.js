(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    esc = (s) =>
      String(s ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  let csrf = "",
    me = null,
    cfg = {},
    recent = [],
    mode = "login";
  let ac;
  const snd = (f = 520, d = 0.05) => {
    if (cfg.sound_enabled == 0) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
      o.connect(g);
      g.connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + d);
    } catch (e) {}
  };
  document.addEventListener(
    "pointerdown",
    (e) => {
      const t = e.target;
      if (
        t.closest &&
        t.closest(
          "button,.app,li,[data-open],.cd,a.dl,select,input[type=checkbox],.gal img",
        )
      )
        snd(
          t.closest("#pad button")
            ? 640
            : t.closest("#dock button")
              ? 420
              : 520,
        );
    },
    true,
  );
  function toast(m, bad) {
    snd(bad ? 200 : 780, bad ? 0.12 : 0.06);
    const t = $("#toast");
    t.textContent = m;
    t.className = bad ? "bad show" : "show";
    setTimeout(() => (t.className = ""), 2800);
  }
  async function api(p, m = "GET", b) {
    let r, j;
    try {
      r = await fetch("api/index.php/" + p, {
        method: m,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
        body: b ? JSON.stringify(b) : undefined,
      });
      const tx = await r.text();
      try {
        j = JSON.parse(tx);
      } catch (e) {
        if (/<html|aes\.js/i.test(tx.slice(0, 400)) && !sessionStorage.gt_rl) {
          sessionStorage.gt_rl = "1";
          location.reload();
          await new Promise(() => {});
        }
        throw new Error(
          "Hosting mengirim halaman keamanan, bukan data. Muat ulang halaman (Ctrl+F5) lalu coba lagi.",
        );
      }
      try {
        sessionStorage.removeItem("gt_rl");
      } catch (e) {}
    } catch (e) {
      if (e && /Hosting mengirim/.test(e.message)) throw e;
      throw new Error(
        "Gagal terhubung ke server. Periksa koneksi internet Anda.",
      );
    }
    if (!r.ok) {
      if (r.status === 423) {
        dev.unlocked = false;
        showLock(true);
      }
      if (r.status === 401 && me) {
        me = null;
        boot();
      }
      throw new Error(j.error || "Terjadi kesalahan");
    }
    return j;
  }
  const safe =
    (f) =>
    async (...a) => {
      try {
        await f(...a);
      } catch (e) {
        toast(e.message, 1);
      }
    };
  function applyCfg() {
    const d = document.body.dataset,
      w = String(cfg.wallpaper || "dusk"),
      tb = $("#tablet");
    d.theme = cfg.theme || "dark";
    d.icon = cfg.icon_size || "medium";
    d.anim = cfg.animation_enabled == 0 ? 0 : 1;
    const scr = $("#screen"); // URL harus absolut: url() di dalam variabel CSS dibaca relatif terhadap file CSS, bukan halaman
    if (w.startsWith("file:")) {
      d.wp = "custom";
      const u = new URL(
          "api/index.php/files/" + parseInt(w.slice(5), 10) + "?inline=1",
          document.baseURI,
        ).href,
        im = new Image();
      im.onerror = () => toast("Gambar wallpaper gagal dimuat", 1);
      im.src = u;
      scr.style.background = `url("${u}") center/cover no-repeat, #0b1020`;
    } else {
      d.wp = w;
      scr.style.background = "";
    }
    tb.style.setProperty("--z", (cfg.dpi || 320) / 320);
    lang = cfg.language || lang;
    applyLang();
    document.body.dataset.cal = cfg.cal_theme || "ocean";
    tick();
  }
  const svg = (d) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const GEN = "M4 6h16v12H4zM9 12h6";
  const APPS = {
    settings: {
      t: "Settings",
      i: "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3",
      run: settingsApp,
    },
    notes: {
      t: "Notes",
      i: "M6 4h12v16H6zM9 8h6M9 12h6M9 16h3",
      run: notesApp,
    },
    calc: {
      t: "Calculator",
      i: "M7 4h10v16H7zM9 7h6M9 11h2M13 11h2M9 15h2M13 15h2",
      run: calcApp,
    },
    notif: {
      t: "Notifications",
      i: "M12 4a5 5 0 00-5 5v4l-2 3h14l-2-3V9a5 5 0 00-5-5zM10 19h4",
      run: notifApp,
    },
    profile: {
      t: "Profile",
      i: "M12 4a4 4 0 100 8 4 4 0 000-8zM5 20c0-4 3-6 7-6s7 2 7 6",
      run: profileApp,
    },
    camera: {
      t: "Camera",
      i: "M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 100 6 3 3 0 000-6z",
      run: cameraApp,
    },
    gallery: {
      t: "Gallery",
      i: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4",
      run: galleryApp,
    },
    files: { t: "File Manager", i: "M3 6h7l2 2h9v11H3z", run: filesApp },
    music: {
      t: "Music",
      i: "M9 18V6l10-2v12M9 18a2 2 0 11-4 0 2 2 0 014 0zM19 16a2 2 0 11-4 0 2 2 0 014 0z",
      run: musicApp,
    },
    calendar: {
      t: "Calendar",
      i: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
      run: calendarApp,
    },
    games: {
      t: "Game Library",
      i: "M6 9h12a3 3 0 013 3v3a2 2 0 01-3.5 1.3L15 14H9l-2.5 2.3A2 2 0 013 15v-3a3 3 0 013-3zM8 11v2M7 12h2",
      run: gamesApp,
    },
    saves: {
      t: "Save Manager",
      i: "M5 4h12l2 2v14H5zM8 4v5h8V4M8 20v-6h8v6",
      run: savesApp,
    },
    achv: {
      t: "Achievements",
      i: "M8 4h8v5a4 4 0 01-8 0zM8 6H5v2a3 3 0 003 3M16 6h3v2a3 3 0 01-3 3M12 13v4M9 20h6",
      run: achvApp,
    },
    board: {
      t: "Leaderboard",
      i: "M5 20V12h4v8M10 20V5h4v15M15 20v-6h4v6",
      run: boardApp,
    },
    studio: {
      t: "Game Studio",
      i: "M4 5h16v11H4zM8 20h8M12 16v4M9 9l-2 2 2 2M15 9l2 2-2 2",
      run: studioApp,
    },
    store: { t: "Play Store", run: storeApp },
    video: { t: "Video", run: videoApp },
    charge: { t: "Pengisian Daya", hide: 1, run: chargeApp },
  };
  let camStream;
  const cleanup = () => {
    gf = null;
    if (camStream) camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
    const g = $("#gv");
    if (g) g.remove();
    document.querySelectorAll("#wb video, #gv video").forEach((v) => v.pause());
    clearInterval(calTimer);
    clearInterval(dlTimer);
    dlTimer = null;
    leaveGame();
  };
  const fmt = (n) =>
    n > 1048576
      ? (n / 1048576).toFixed(1) + " MB"
      : Math.ceil(n / 1024) + " KB";
  const url = (id, inl) => `api/index.php/files/${id}${inl ? "?inline=1" : ""}`;
  async function upload(file) {
    const fd = new FormData();
    fd.append("file", file, file.name);
    let r, j;
    try {
      r = await fetch("api/index.php/files", {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": csrf },
        body: fd,
      });
      j = await r.json();
    } catch (e) {
      throw new Error("Upload gagal: koneksi terputus atau respons bukan JSON");
    }
    if (!r.ok) {
      if (r.status === 423) {
        dev.unlocked = false;
        showLock(true);
      }
      throw new Error(j.error || "Upload gagal");
    }
    return j.file;
  }
  async function filesApp(el) {
    const r = await api("files"),
      pct = Math.round((r.usage / r.quota) * 100);
    const rows = r.files
      .map(
        (f) =>
          `<tr><td>${esc(f.original_name)}${f.missing ? " <small>(file fisik hilang)</small>" : ""}</td><td>${esc(f.mime_type)}</td><td>${fmt(f.file_size)}</td><td>${esc(f.created_at)}</td><td>${f.missing ? "" : `<a class="dl" href="${url(f.id)}">Unduh</a> `}<button data-del="${f.id}">Hapus</button></td></tr>`,
      )
      .join("");
    el.innerHTML = `<p>Penyimpanan: ${fmt(r.usage)} / ${fmt(r.quota)} (${pct}%)</p><input type="file" id="fu"><p class="sm">Diizinkan: gambar, mp3/wav/ogg, mp4, pdf, txt, md, csv. Maks 5 MB (musik 20 MB, video 35 MB).</p>${rows ? `<table>${rows}</table>` : "<p>Belum ada file.</p>"}`;
    el.onchange = safe(async (e) => {
      if (e.target.id === "fu" && e.target.files[0]) {
        await upload(e.target.files[0]);
        toast("Berhasil diunggah");
        await filesApp(el);
      }
    });
    el.onclick = safe(async (e) => {
      const id = e.target.dataset.del;
      if (id && confirm("Hapus file ini?")) {
        await api("files/" + id, "DELETE");
        toast("File dihapus");
        await filesApp(el);
      }
    });
  }
  async function galleryApp(el) {
    const r = await api("files?cat=media"),
      by = {};
    r.files.forEach((f) => (by[f.created_at.slice(0, 10)] ||= []).push(f));
    el.innerHTML = r.files.length
      ? Object.entries(by)
          .map(
            ([d, a]) =>
              `<h4>${esc(d)}</h4><div class="gal">${a
                .map((f) => {
                  const v = f.category === "video";
                  return `<div class="th${f.missing ? " miss" : ""}" data-id="${f.id}" data-v="${v ? 1 : 0}" data-m="${f.missing ? 1 : 0}">${f.missing ? '<i class="mi">⚠ File hilang<br>ketuk untuk hapus</i>' : v ? `<video preload="metadata" muted src="${url(f.id, 1)}#t=0.5"></video><i>▶ Video</i>` : `<img loading="lazy" alt="${esc(f.original_name)}" src="${url(f.id, 1)}">`}</div>`;
                })
                .join("")}</div>`,
          )
          .join("")
      : "<p>Belum ada foto atau video. Ambil foto lewat Kamera, atau unggah lewat File Manager / Video.</p>";
    el.onclick = (e) => {
      const t = e.target.closest(".th");
      if (!t) return;
      const id = t.dataset.id,
        v = t.dataset.v === "1",
        miss = t.dataset.m === "1";
      const g = document.createElement("div");
      g.id = "gv";
      g.innerHTML = `${miss ? "<p>File ini sudah tidak ada di server. Hapus saja catatannya.</p>" : v ? `<video controls autoplay playsinline src="${url(id, 1)}"></video>` : `<img src="${url(id, 1)}" alt="">`}<div>${miss ? "" : `<a class="dl" href="${url(id)}">Unduh</a> `}<button id="gd">Hapus</button> <button id="gc">Tutup</button></div>`;
      $("#win").append(g);
      const close = () => {
        const m = g.querySelector("video");
        if (m) m.pause();
        g.remove();
      };
      g.onclick = safe(async (ev) => {
        if (ev.target.id === "gc") close();
        if (ev.target.id === "gd" && confirm("Hapus file ini?")) {
          await api("files/" + id, "DELETE");
          close();
          await galleryApp(el);
        }
      });
    };
  }
  async function videoApp(el) {
    const r = await api("files?cat=video");
    el.innerHTML = `<input type="file" id="vu" accept=".mp4,video/mp4"><p class="sm">Format MP4, maksimal 35 MB. Video juga tampil di Galeri.</p>${r.files.length ? `<div class="vgrid">${r.files.map((f) => `<div class="vc" data-id="${f.id}"><video preload="metadata" muted src="${url(f.id, 1)}#t=0.5"></video><b>${esc(f.original_name)}</b><small>${fmt(f.file_size)}</small></div>`).join("")}</div>` : "<p>Belum ada video. Unggah file MP4.</p>"}`;
    const play = (f) => {
      el.innerHTML = `<div class="vp"><video controls autoplay playsinline src="${url(f.id, 1)}"></video><div><button id="vb">← Kembali</button> <a class="dl" href="${url(f.id)}">Unduh</a> <button data-del="${f.id}">Hapus</button></div></div>`;
    };
    el.onchange = safe(async (e) => {
      const f = e.target.files && e.target.files[0];
      if (e.target.id !== "vu" || !f) return;
      if (!/\.mp4$/i.test(f.name))
        throw new Error("Hanya file MP4 yang diizinkan");
      await upload(f);
      toast("Video diunggah");
      await videoApp(el);
    });
    el.onclick = safe(async (e) => {
      const c = e.target.closest(".vc"),
        d = e.target.dataset;
      if (c) play(r.files.find((f) => f.id == c.dataset.id));
      else if (e.target.id === "vb") {
        cleanup();
        await videoApp(el);
      } else if (d.del && confirm("Hapus video ini?")) {
        await api("files/" + d.del, "DELETE");
        toast("Video dihapus");
        await videoApp(el);
      }
    });
  }
  async function cameraApp(el) {
    try {
      await GTCamera.mount(el, {
        upload,
        toast,
        snd,
        setStream: (s) => {
          camStream = s;
        },
        gallery: () => open("gallery"),
      });
    } catch (e) {
      toast(e.message, 1);
    }
  }
  async function calendarApp(el) {
    const n0 = nowD();
    let y = n0.getFullYear(),
      mo = n0.getMonth(),
      sel = n0.getDate(),
      ev = [],
      edit = null;
    const loc = (s) => new Date(s.replace(" ", "T") + "Z"),
      pad = (n) => String(n).padStart(2, "0"),
      hm = (d) =>
        d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const draw = () => {
      const first = new Date(y, mo, 1).getDay(),
        n = new Date(y, mo + 1, 0).getDate(),
        cnt = {};
      ev.forEach((e) => {
        const d = loc(e.start_at).getDate();
        cnt[d] = (cnt[d] || 0) + 1;
      });
      let cells = "";
      for (let i = 0; i < first; i++) cells += "<i></i>";
      for (let d = 1; d <= n; d++)
        cells += `<button class="cd ${d === sel ? "sel" : ""} ${isToday(y, mo, d) ? "today" : ""}" data-d="${d}">${d}${cnt[d] ? `<small>•${cnt[d]}</small>` : ""}</button>`;
      const day = ev.filter((e) => loc(e.start_at).getDate() === sel),
        cur = ev.find((e) => e.id == edit),
        cd = cur && loc(cur.start_at);
      el.innerHTML = `<div class="ccl" id="ccl">${nowD().toLocaleString("id-ID", CLK)}</div><div class="ch"><button id="cp">‹</button><b>${new Date(y, mo).toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</b><button id="cn">›</button><button id="ct">Hari ini</button></div>
<div class="cg">${["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"].map((x) => `<small>${x}</small>`).join("")}${cells}</div><h4>Agenda tanggal ${sel}</h4>
${day.length ? day.map((e) => `<div class="nt"><b>${esc(e.title)}</b> · ${hm(loc(e.start_at))}<br>${esc(e.description)}<br><button data-ed="${e.id}">Ubah</button> <button data-dl="${e.id}">Hapus</button></div>`).join("") : '<p class="sm">Belum ada agenda.</p>'}
<div class="form"><input id="et" placeholder="Judul agenda" maxlength="100" value="${esc(cur?.title)}"><input id="etm" type="time" value="${cd ? pad(cd.getHours()) + ":" + pad(cd.getMinutes()) : "09:00"}"><input id="ed" placeholder="Deskripsi" maxlength="500" value="${esc(cur?.description)}"><button class="pri" id="es" style="max-width:220px">${cur ? "Simpan perubahan" : "Tambah agenda"}</button>${cur ? ' <button id="ec">Batal</button>' : ""}</div>`;
    };
    const load = async () => {
      const a = new Date(y, mo, 1),
        b = new Date(y, mo + 1, 1);
      ev = (
        await api(
          "events?from=" +
            encodeURIComponent(a.toISOString()) +
            "&to=" +
            encodeURIComponent(b.toISOString()),
        )
      ).events;
      draw();
    };
    el.onclick = safe(async (e) => {
      const t = e.target,
        id = t.id,
        ds = t.dataset;
      if (id === "ct") {
        const n = nowD();
        y = n.getFullYear();
        mo = n.getMonth();
        sel = n.getDate();
        edit = null;
        await load();
      } else if (id === "cp" || id === "cn") {
        mo += id === "cn" ? 1 : -1;
        if (mo < 0) {
          mo = 11;
          y--;
        }
        if (mo > 11) {
          mo = 0;
          y++;
        }
        sel = 1;
        edit = null;
        await load();
      } else if (ds.d) {
        sel = +ds.d;
        edit = null;
        draw();
      } else if (ds.ed) {
        edit = ds.ed;
        draw();
      } else if (id === "ec") {
        edit = null;
        draw();
      } else if (ds.dl && confirm("Hapus agenda ini?")) {
        await api("events/" + ds.dl, "DELETE");
        toast("Agenda dihapus");
        await load();
      } else if (id === "es") {
        const title = $("#et").value.trim(),
          tm = $("#etm").value;
        if (!title) throw new Error("Judul agenda wajib diisi");
        if (!tm) throw new Error("Jam wajib diisi");
        const [h, mi] = tm.split(":"),
          body = {
            title,
            description: $("#ed").value,
            start_at: new Date(y, mo, sel, +h, +mi).toISOString(),
          };
        if (edit) await api("events/" + edit, "PATCH", body);
        else await api("events", "POST", body);
        edit = null;
        toast("Agenda tersimpan");
        await load();
      }
    });
    await load();
    clearInterval(calTimer);
    calTimer = setInterval(() => {
      const e = $("#ccl");
      if (!e) {
        clearInterval(calTimer);
        return;
      }
      e.textContent = nowD().toLocaleString("id-ID", CLK);
    }, 1000);
  }
  // ---- Pemutar musik GLOBAL: terus berbunyi saat aplikasi diminimalkan / pindah ke Home / membuka aplikasi lain (seperti HP). Berhenti hanya saat aplikasi Musik ditutup (×), tombol ✕ di mini-player, atau logout. ----
  const MP = { au: new Audio(), list: [], i: -1, id: null, title: "" };
  MP.au.volume = 0.8;
  const mpHas = () => !!MP.au.getAttribute("src");
  const mpFmt = (s) =>
    isFinite(s)
      ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")
      : "0:00";
  function mpMini() {
    // mini-player tampil bila ada lagu aktif dan jendela Musik sedang tidak dibuka
    const m = $("#mini");
    if (!m) return;
    const show = mpHas() && !(curApp === "music" && !$("#win").hidden);
    m.hidden = !show;
    if (show) {
      $("#mmt").textContent = MP.title || "Musik";
      $("#mmp").textContent = MP.au.paused ? "▶" : "⏸";
    }
  }
  function mpSync() {
    // sinkronkan UI aplikasi Musik (bila terbuka) dengan keadaan pemutar
    const t = $("#mt");
    if (t) t.textContent = MP.title || "Pilih lagu";
    const b = $("#mpl");
    if (b) b.textContent = MP.au.paused ? "▶" : "⏸";
    const r = $("#mb");
    if (r)
      r.value = MP.au.duration ? (MP.au.currentTime / MP.au.duration) * 100 : 0;
    const x = $("#mtm");
    if (x)
      x.textContent = mpFmt(MP.au.currentTime) + " / " + mpFmt(MP.au.duration);
    document
      .querySelectorAll("#ml li[data-i]")
      .forEach((li) =>
        li.classList.toggle(
          "now",
          MP.id != null &&
            MP.list[+li.dataset.i] &&
            MP.list[+li.dataset.i].id === MP.id,
        ),
      );
    mpMini();
  }
  function mpPlay(n) {
    if (!MP.list.length) return;
    MP.i = (n + MP.list.length) % MP.list.length;
    const f = MP.list[MP.i];
    MP.id = f.id;
    MP.title = f.original_name;
    MP.au.src = url(f.id, 1);
    MP.au.play().catch(() => toast("Gagal memutar lagu", 1));
    mpMeta();
    mpSync();
  }
  function mpStop() {
    MP.au.pause();
    MP.au.removeAttribute("src");
    try {
      MP.au.load();
    } catch (e) {}
    MP.i = -1;
    MP.id = null;
    MP.title = "";
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
    mpSync();
  }
  function mpToggle() {
    if (!mpHas()) return mpPlay(Math.max(MP.i, 0));
    MP.au.paused ? MP.au.play() : MP.au.pause();
  }
  function mpMeta() {
    // kontrol media di notifikasi/kunci layar HP (Media Session API)
    if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: MP.title,
        artist: "INFIRO Musik",
      });
      const h = navigator.mediaSession.setActionHandler.bind(
        navigator.mediaSession,
      );
      h("play", () => MP.au.play());
      h("pause", () => MP.au.pause());
      h("previoustrack", () => mpPlay(MP.i - 1));
      h("nexttrack", () => mpPlay(MP.i + 1));
    } catch (e) {}
  }
  MP.au.ontimeupdate = () => {
    if ($("#mb")) mpSync();
  };
  MP.au.onplay = MP.au.onpause = () => mpSync();
  MP.au.onended = () => mpPlay(MP.i + 1);
  MP.au.onerror = () => {
    if (mpHas()) toast("Format audio tidak didukung browser", 1);
  };
  $("#mmp").onclick = mpToggle;
  $("#mmn").onclick = () => mpPlay(MP.i + 1);
  $("#mmv").onclick = () => mpPlay(MP.i - 1);
  $("#mmx").onclick = mpStop;
  $("#mmt").onclick = () => open("music");
  async function musicApp(el) {
    const r = await api("files?cat=music"),
      list = (MP.list = r.files);
    MP.i = MP.id != null ? list.findIndex((f) => f.id === MP.id) : -1;
    el.innerHTML = `<input type="file" id="mu" accept=".mp3,.wav,.ogg"><div class="mp"><b id="mt">Pilih lagu</b><div><button id="mpv">⏮</button> <button id="mpl">▶</button> <button id="mnx">⏭</button></div><input type="range" id="mb" value="0" min="0" max="100"><small id="mtm">0:00 / 0:00</small><label class="sm">Volume <input type="range" id="mv" min="0" max="1" step="0.05" value="${MP.au.volume}"></label><small class="sm">Tekan Home/– untuk meminimalkan: musik tetap berbunyi. Tekan × untuk menutup &amp; menghentikan.</small></div><ul id="ml">${list.length ? list.map((f, n) => `<li data-i="${n}">${esc(f.original_name)} <small>${fmt(f.file_size)}</small></li>`).join("") : '<li class="empty">Belum ada lagu. Unggah mp3/wav/ogg.</li>'}</ul>`;
    mpSync();
    el.onclick = (e) => {
      const t = e.target;
      if (t.closest("li[data-i]")) mpPlay(+t.closest("li").dataset.i);
      else if (t.id === "mnx") mpPlay(MP.i + 1);
      else if (t.id === "mpv") mpPlay(MP.i - 1);
      else if (t.id === "mpl") mpToggle();
    };
    el.oninput = (e) => {
      if (e.target.id === "mv") MP.au.volume = +e.target.value;
      else if (e.target.id === "mb" && MP.au.duration)
        MP.au.currentTime = (e.target.value / 100) * MP.au.duration;
    };
    el.onchange = safe(async (e) => {
      if (e.target.id === "mu" && e.target.files[0]) {
        await upload(e.target.files[0]);
        toast("Lagu diunggah");
        await musicApp(el);
      }
    });
  }
  const seen = new Set();
  async function remind() {
    if (!me || !L.hidden) return;
    try {
      (await api("events?upcoming=1")).events.forEach((e) => {
        if (!seen.has(e.id)) {
          seen.add(e.id);
          toast("Pengingat: " + e.title + " sebentar lagi");
        }
      });
    } catch (e) {}
  }
  let gf = null;
  window.addEventListener("message", (e) => {
    if (!gf || e.source !== gf.contentWindow || !e.data) return;
    if (gf.dataset.ext) {
      if (e.data.type === "infiro:ls") queueLs(e.data);
      else if (e.data.type === "infiro:st") storeCall(e.data);
      else if (e.data.type === "infiro:act") activity();
      return;
    } // game unggahan (origin 'null')
    if (e.origin !== location.origin) return;
    if (e.data.type === "gametab:activity") activity();
    else if (e.data.type === "gametab:exit") open("games");
  });
  async function gamesApp(el) {
    const r = await api("games");
    if (!r.games.length) {
      el.innerHTML =
        '<h3>Game Library</h3><p>Belum ada game terpasang. Unduh game dari Play Store.</p><button class="go" id="gps">Buka Play Store</button>';
      el.onclick = (e) => {
        if (e.target.id === "gps") open("store");
      };
      return;
    }
    el.innerHTML = `<div class="glib"><h3>Pustaka Game</h3><div class="ggrid">${r.games.map((g) => `<button class="gt" data-open="${esc(g.slug)}"><span class="gi">${artFor(g)}</span><b>${esc(g.name)}</b></button>`).join("")}</div></div><div class="gmo" id="gmo" hidden></div>`;
    const sheet = (slug) => {
      const g = r.games.find((x) => x.slug === slug),
        act = g.status === "active",
        hs = g.has_save > 0,
        s = esc(g.slug);
      $("#gmo").innerHTML =
        `<div class="gsh"><button class="gxx" data-close="1" aria-label="Tutup">×</button><span class="gi">${artFor(g)}</span><h3>${esc(g.name)}</h3><p>${esc(g.genre)} · ${act ? "Tersedia" : "Segera hadir"}</p><p>${Math.round(g.total_play_seconds / 60)} mnt · skor terbaik ${g.best_score}</p>${act ? `<div class="gb"><button class="go" data-play="${s}">${hs ? "Main baru" : "Play"}</button>${hs ? `<button class="go2" data-cont="${s}">Continue</button><button data-reset="${s}">Reset</button>` : ""}</div>` : "<button disabled>Segera hadir</button>"}</div>`;
      $("#gmo").hidden = false;
    };
    const launch = (slug, isNew) => {
      const g = r.games.find((x) => x.slug === slug),
        ext = g && g.kind === "upload";
      el.innerHTML = ext
        ? `<div class="gbar"><button id="gx">← Library</button><b>${esc(g.name)}</b></div><iframe id="gfr" title="Game" sandbox="allow-scripts allow-pointer-lock allow-modals allow-forms" src="api/index.php/ugames/${encodeURIComponent(slug)}/play"></iframe>`
        : `<iframe id="gfr" title="Game" src="games/${encodeURIComponent(slug)}/index.php${isNew ? "?new=1" : ""}"></iframe>`;
      gf = $("#gfr");
      if (ext) {
        enterGame();
        gf.dataset.ext = "1";
        gf.dataset.slug = slug;
        gf.onload = () => {
          try {
            gf.contentWindow.focus();
          } catch (e) {}
        };
      } else
        gf.onload = () => {
          try {
            gf.contentWindow.focus();
          } catch (e) {}
          gf.contentWindow.postMessage(
            { type: "gametab:sound", on: cfg.sound_enabled != 0 },
            location.origin,
          );
        };
      enterGame();
    };
    el.onclick = safe(async (e) => {
      const d = e.target.dataset,
        op = e.target.closest("[data-open]");
      if (op) return sheet(op.dataset.open);
      if (d.close || e.target.id === "gmo") {
        $("#gmo").hidden = true;
        return;
      }
      if (e.target.id === "gx") {
        gf = null;
        await gamesApp(el);
        return;
      }
      if (d.cont) launch(d.cont, false);
      else if (d.play) {
        if (
          e.target.textContent === "Main baru" &&
          !confirm("Mulai baru? Save lama baru tertimpa saat Anda menyimpan.")
        )
          return;
        launch(d.play, true);
      } else if (
        d.reset &&
        confirm("Reset progres game ini? Game lain tidak terpengaruh.")
      ) {
        await api("games/" + d.reset + "/progress", "DELETE");
        toast("Progres game direset");
        await gamesApp(el);
      }
    });
    if (pend) {
      const p = pend;
      pend = null;
      launch(p, false);
    }
  }
  async function savesApp(el) {
    const r = await api("saves");
    el.innerHTML = r.saves.length
      ? `<p class="sm">Status: tersinkron dengan server</p><table>${r.saves.map((s) => `<tr><td>${esc(s.name)}</td><td>slot ${esc(s.slot_name)}</td><td>Lv ${esc(s.level)} · skor ${esc(s.score)}</td><td>v${s.save_version}</td><td>${esc(s.updated_at)}</td><td><button data-del="${esc(s.slug)}/${s.id}">Hapus</button></td></tr>`).join("")}</table>`
      : "<p>Belum ada save.</p>";
    el.onclick = safe(async (e) => {
      const d = e.target.dataset.del;
      if (d && confirm("Hapus save ini? Game lain tidak terpengaruh.")) {
        await api("games/" + d.replace("/", "/save/"), "DELETE");
        toast("Save dihapus");
        await savesApp(el);
      }
    });
  }
  async function achvApp(el) {
    const [a, g] = await Promise.all([api("achievements"), api("games")]);
    el.innerHTML = `<h3>Total poin: ${a.points}</h3>${a.achievements.map((x) => `<div class="nt ${x.unlocked_at ? "unread" : ""}" style="${x.unlocked_at ? "" : "opacity:.55"}"><b>${esc(x.name)}</b> · ${x.points} poin · <small>${esc(x.game)}</small><br>${esc(x.description)}<br><small>${x.unlocked_at ? "Terbuka: " + esc(x.unlocked_at) : "Terkunci"}</small></div>`).join("")}<h4>Statistik game</h4><table>${g.games
      .filter((x) => x.status === "active")
      .map(
        (x) =>
          `<tr><td>${esc(x.name)}</td><td>${Math.round(x.total_play_seconds / 60)} mnt</td><td>Skor terbaik ${x.best_score}</td><td>Level ${x.current_level}</td></tr>`,
      )
      .join("")}</table>`;
  }
  async function boardApp(el) {
    const games = (await api("games")).games.filter(
      (x) => x.status === "active",
    );
    let page = 1,
      game = "";
    const load = async () => {
      const r = await api(
          "leaderboard?page=" +
            page +
            (game ? "&game=" + encodeURIComponent(game) : ""),
        ),
        pages = Math.max(1, Math.ceil(r.total / r.per_page));
      el.innerHTML = `<select id="lg"><option value="">Semua game</option>${games.map((x) => `<option value="${esc(x.slug)}" ${game === x.slug ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>${r.rows.length ? `<table><tr><td>#</td><td>Pemain</td><td>Game</td><td>Skor</td><td>Waktu (UTC)</td></tr>${r.rows.map((x) => `<tr ${x.mine ? 'style="font-weight:700"' : ""}><td>${x.rank}</td><td>${esc(x.display_name)}</td><td>${esc(x.game)}</td><td>${x.score}</td><td>${esc(x.achieved_at)}</td></tr>`).join("")}</table>` : "<p>Belum ada skor.</p>"}<p><button id="lp" ${page <= 1 ? "disabled" : ""}>‹</button> Hal ${page}/${pages} <button id="ln" ${page >= pages ? "disabled" : ""}>›</button></p>`;
    };
    el.onchange = safe(async (e) => {
      if (e.target.id === "lg") {
        game = e.target.value;
        page = 1;
        await load();
      }
    });
    el.onclick = safe(async (e) => {
      if (e.target.id === "lp" && page > 1) {
        page--;
        await load();
      } else if (e.target.id === "ln") {
        page++;
        await load();
      }
    });
    await load();
  }
  // ---- Ikon aplikasi bergaya ponsel (SVG, gradient didefinisikan sekali) ----
  const GR = {
    wh: ["#ffffff", "#e5e7eb"],
    camera: ["#6b7280", "#1f2937"],
    files: ["#38bdf8", "#1d4ed8"],
    music: ["#fb7185", "#e11d48"],
    calc: ["#374151", "#111827"],
    settings: ["#9ca3af", "#4b5563"],
    notif: ["#f87171", "#dc2626"],
    profile: ["#60a5fa", "#2563eb"],
    games: ["#a78bfa", "#6d28d9"],
    saves: ["#34d399", "#059669"],
    achv: ["#fde047", "#f59e0b"],
    board: ["#fb923c", "#ea580c"],
    studio: ["#818cf8", "#4338ca"],
    video: ["#f472b6", "#be185d"],
  };
  document.body.insertAdjacentHTML(
    "afterbegin",
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
      Object.entries(GR)
        .map(
          ([k, [a, b]]) =>
            `<linearGradient id="g_${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`,
        )
        .join("") +
      "</defs></svg>",
  );
  const mk = (g, s) =>
    `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="url(#g_${g})"/>${s}</svg>`;
  const band = (c) =>
    `<path d="M0 14a14 14 0 0114-14h36a14 14 0 0114 14v7H0z" fill="${c}"/>`;
  const ICON = {
    camera: () =>
      mk(
        "camera",
        '<rect x="9" y="20" width="46" height="31" rx="7" fill="#e5e7eb"/><rect x="21" y="14" width="16" height="9" rx="3" fill="#e5e7eb"/><circle cx="32" cy="36" r="13" fill="#1f2937"/><circle cx="32" cy="36" r="9.5" fill="#2563eb"/><circle cx="32" cy="36" r="5" fill="#0f172a"/><circle cx="29" cy="33" r="1.8" fill="#fff" opacity=".85"/><circle cx="48" cy="26" r="2.2" fill="#f59e0b"/>',
      ),
    gallery: () =>
      mk(
        "wh",
        '<g transform="translate(32 32)">' +
          [
            "#f87171",
            "#fb923c",
            "#fde047",
            "#4ade80",
            "#2dd4bf",
            "#60a5fa",
            "#a78bfa",
            "#f472b6",
          ]
            .map(
              (c, i) =>
                `<ellipse cy="-11" rx="6" ry="11" fill="${c}" opacity=".82" transform="rotate(${i * 45})"/>`,
            )
            .join("") +
          "</g>",
      ),
    files: () =>
      mk(
        "files",
        '<path d="M11 21a4 4 0 014-4h11l5 5h18a4 4 0 014 4v2H11z" fill="#bfdbfe"/><rect x="11" y="26" width="42" height="24" rx="4" fill="#fff"/>',
      ),
    music: () =>
      mk(
        "music",
        '<path d="M26 18l22-5v25" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 18v24" stroke="#fff" stroke-width="4"/><ellipse cx="21" cy="43" rx="7" ry="5.5" fill="#fff"/><ellipse cx="43" cy="39" rx="7" ry="5.5" fill="#fff"/>',
      ),
    notes: () =>
      mk(
        "wh",
        band("#fbbf24") +
          '<path d="M10 32h44M10 40h44M10 48h30" stroke="#d1d5db" stroke-width="2.4" stroke-linecap="round"/>',
      ),
    calendar: () => {
      const d = nowD();
      return mk(
        "wh",
        band("#ef4444") +
          `<text x="32" y="15.5" font-size="9" font-weight="700" fill="#fff" text-anchor="middle" font-family="system-ui,sans-serif">${d.toLocaleDateString("id-ID", { weekday: "short" }).toUpperCase()}</text><text x="32" y="52" font-size="29" font-weight="600" fill="#111827" text-anchor="middle" font-family="system-ui,sans-serif">${d.getDate()}</text>`,
      );
    },
    calc: () =>
      mk(
        "calc",
        '<text x="52" y="23" font-size="13" fill="#fff" text-anchor="end" font-family="system-ui,sans-serif">0</text><g fill="#6b7280"><circle cx="16" cy="36" r="5.5"/><circle cx="30" cy="36" r="5.5"/><circle cx="16" cy="50" r="5.5"/><circle cx="30" cy="50" r="5.5"/></g><g fill="#f59e0b"><circle cx="46" cy="36" r="5.5"/><circle cx="46" cy="50" r="5.5"/></g>',
      ),
    settings: () =>
      mk(
        "settings",
        [0, 1, 2, 3, 4, 5, 6, 7]
          .map(
            (i) =>
              `<rect x="29" y="8" width="6" height="11" rx="2" fill="#e5e7eb" transform="rotate(${i * 45} 32 32)"/>`,
          )
          .join("") +
          '<circle cx="32" cy="32" r="17" fill="#e5e7eb"/><circle cx="32" cy="32" r="8" fill="#4b5563"/>',
      ),
    notif: () =>
      mk(
        "notif",
        '<path d="M32 12c-8 0-13 6-13 14v8l-5 7h36l-5-7v-8c0-8-5-14-13-14z" fill="#fff"/><path d="M27 46a5 5 0 0010 0z" fill="#fff"/><circle cx="32" cy="11" r="3" fill="#fff"/>',
      ),
    profile: () =>
      mk(
        "profile",
        '<circle cx="32" cy="24" r="10" fill="#fff"/><path d="M12 54c0-12 9-18 20-18s20 6 20 18z" fill="#fff"/>',
      ),
    games: () =>
      mk(
        "games",
        '<path d="M18 22h28c6 0 10 6 11 14l1 8c.5 4-4 6-7 3l-6-7H19l-6 7c-3 3-7.5 1-7-3l1-8c1-8 5-14 11-14z" fill="#fff"/><path d="M20 30v8M16 34h8" stroke="#6d28d9" stroke-width="3" stroke-linecap="round"/><circle cx="43" cy="32" r="2.5" fill="#6d28d9"/><circle cx="48" cy="37" r="2.5" fill="#6d28d9"/>',
      ),
    saves: () =>
      mk(
        "saves",
        '<path d="M14 12h30l8 8v32H14z" fill="#fff"/><rect x="21" y="12" width="20" height="13" fill="#a7f3d0"/><rect x="34" y="14" width="4" height="9" fill="#059669"/><rect x="20" y="34" width="24" height="18" rx="2" fill="#059669" opacity=".85"/>',
      ),
    achv: () =>
      mk(
        "achv",
        '<path d="M20 14h24v14a12 12 0 01-24 0z" fill="#fff"/><path d="M20 18h-8c0 8 3 12 9 13M44 18h8c0 8-3 12-9 13" stroke="#fff" stroke-width="3" fill="none"/><rect x="29" y="38" width="6" height="8" fill="#fff"/><rect x="21" y="46" width="22" height="6" rx="2" fill="#fff"/><path d="M32 18l2 4 4.5.6-3.2 3 .8 4.4-4.1-2.2-4.1 2.2.8-4.4-3.2-3 4.5-.6z" fill="#f59e0b"/>',
      ),
    board: () =>
      mk(
        "board",
        '<rect x="10" y="34" width="14" height="18" rx="2" fill="#fff" opacity=".9"/><rect x="25" y="24" width="14" height="28" rx="2" fill="#fff"/><rect x="40" y="40" width="14" height="12" rx="2" fill="#fff" opacity=".8"/><path d="M32 8l2.5 5 5.5.8-4 3.9.9 5.4-4.9-2.6-4.9 2.6.9-5.4-4-3.9 5.5-.8z" fill="#fde047"/>',
      ),
    studio: () =>
      mk(
        "studio",
        '<path d="M24 22L12 32l12 10M40 22l12 10-12 10" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M35 17l-6 30" stroke="#c7d2fe" stroke-width="4" stroke-linecap="round"/>',
      ),
  };
  ICON.store = () =>
    mk(
      "wh",
      '<path d="M16 10L34 32 16 54z" fill="#29b6f6"/><path d="M16 10L34 32 45 26.8z" fill="#00e676"/><path d="M16 54L34 32 45 37.2z" fill="#ff5252"/><path d="M34 32L45 26.8 54 32 45 37.2z" fill="#ffd600"/>',
    );
  ICON.video = () =>
    mk(
      "video",
      '<rect x="10" y="18" width="34" height="28" rx="6" fill="#fff"/><path d="M46 28l10-6v20l-10-6z" fill="#fff"/><path d="M22 26v12l10-6z" fill="#be185d"/>',
    );
  ICON.charge = () =>
    mk("saves", '<path d="M36 10L18 36h12l-4 18 20-28H34z" fill="#fff"/>');
  const icon = (k) => (ICON[k] || ICON.files)();
  function renderIcons() {
    $("#icons").innerHTML = Object.entries(APPS)
      .filter(([k, a]) => !a.hide)
      .map(
        ([k, a]) =>
          `<button class="app ${a.proto ? "proto" : ""}" data-app="${k}"><i>${icon(k)}</i>${appName(k)}${a.proto ? "<small>prototipe</small>" : ""}</button>`,
      )
      .join("");
  }
  function open(k) {
    cleanup();
    const a = APPS[k],
      el = $("#wb");
    el.onchange = el.oninput = el.onclick = null;
    curApp = k;
    enterApp();
    mpMini();
    recent = [k, ...recent.filter((x) => x !== k)].slice(0, 5);
    $("#wt").textContent = appName(k);
    $("#win").hidden = false;
    $("#recent").hidden = true;
    if (a.proto) {
      el.innerHTML =
        "<p><b>Prototipe.</b> Aplikasi ini dikerjakan di tahap berikutnya dan belum berfungsi.</p>";
      return;
    }
    el.innerHTML = "<p>Memuat…</p>";
    safe(async () => a.run(el))();
  }
  // ---- Aplikasi layar penuh (mengisi seluruh layar perangkat, bilah navigasi di bawah) ----
  let curApp = null;
  const enterApp = () => {
    $("#ui").classList.add("appfull");
    $("#gnav").hidden = false;
    $("#gback").title = "Kembali";
  };
  const leaveApp = () => {
    $("#ui").classList.remove("appfull");
    if (!$("#ui").classList.contains("gamemode")) $("#gnav").hidden = true;
  };
  const home = () => {
    cleanup();
    $("#win").hidden = true;
    $("#recent").hidden = true;
    curApp = null;
    leaveApp();
    mpMini();
    sideAct = "home";
    renderSide();
    refreshHome();
  };
  async function settingsApp(el) {
    const WP = {
      dusk: "#3b2a63,#f08a4b",
      aurora: "#1b1060,#0b3a7a",
      nebula: "#3b0a5e,#a8327d",
      sunset: "#ff7e5f,#6a3093",
      ocean: "#021b3a,#16b6c9",
      forest: "#04210f,#65a30d",
      midnight: "#312e81,#0b1020",
      crimson: "#450a0a,#f97316",
      mint: "#064e3b,#99f6e4",
      galaxy: "#7c3aed,#070b1f",
    };
    const o = (n, a) =>
      `<select id="s_${n}">${a.map((v) => `<option ${cfg[n] == v ? "selected" : ""}>${v}</option>`).join("")}</select>`;
    el.innerHTML = `<div class="form"><label>Tema ${o("theme", ["dark", "light"])}</label>
<label>Bahasa / Language <select id="s_language">${[
      ["id", "Indonesia"],
      ["en", "English"],
      ["ar", "العربية"],
      ["ja", "日本語"],
      ["zh", "中文"],
    ]
      .map(
        ([v, n]) =>
          `<option value="${v}" ${(cfg.language || "id") === v ? "selected" : ""}>${n}</option>`,
      )
      .join("")}</select></label>
<label>Wallpaper (10 pilihan atau dari Galeri)</label><div class="wps">${Object.keys(
      WP,
    )
      .map(
        (w) =>
          `<button class="wp ${cfg.wallpaper === w ? "sel" : ""}" data-wp="${w}" title="${w}" style="background:linear-gradient(135deg,${WP[w]})"></button>`,
      )
      .join(
        "",
      )}<button id="wpg">Dari Galeri</button></div><div id="wpgal"></div>
<label>Kepadatan layar tablet: <b id="dv">${cfg.dpi || 320}</b> dpi <input type="range" id="s_dpi" min="160" max="640" step="20" value="${cfg.dpi || 320}"></label><p class="sm" id="dres"></p><p class="sm">DPI hanya mengubah kerapatan tampilan di dalam layar tablet (semakin besar, semakin besar tampilannya). Bingkai tablet selalu mengikuti ukuran perangkat Anda.</p>
<label>Jam tablet <select id="s_clockmode"><option value="auto" ${cfg.clock_offset == null ? "selected" : ""}>Ikuti jam perangkat (otomatis)</option><option value="manual" ${cfg.clock_offset != null ? "selected" : ""}>Atur manual</option></select></label>
<div id="clk" ${cfg.clock_offset == null ? "hidden" : ""}><input type="datetime-local" id="clkv" value="${tl(nowD())}"><button class="go" id="clka">Terapkan</button></div>
<label>Tema kalender <select id="s_cal_theme">${["ocean", "sunset", "forest", "rose", "mono", "neon"].map((v) => `<option ${cfg.cal_theme === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
<label>Ukuran ikon ${o("icon_size", ["small", "medium", "large"])}</label>
<label><input type="checkbox" id="s_animation_enabled" ${cfg.animation_enabled == 1 ? "checked" : ""}> Animasi</label><label><input type="checkbox" id="s_sound_enabled" ${cfg.sound_enabled == 1 ? "checked" : ""}> Suara antarmuka</label>
<h4>Kunci layar tablet</h4><p class="sm">PIN ini hanya berlaku untuk tablet (browser) ini. Ganti password tab dengan PIN 4-6 angka.</p>
<button id="tpo">Ganti password tab</button><div id="tpf" hidden><input id="tp0" type="password" inputmode="numeric" maxlength="6" placeholder="PIN saat ini" autocomplete="off"><input id="tp1" type="password" inputmode="numeric" maxlength="6" placeholder="PIN baru (4-6 angka)" autocomplete="off"><input id="tp2" type="password" inputmode="numeric" maxlength="6" placeholder="Konfirmasi PIN baru" autocomplete="off"><button id="tps" class="pri" style="max-width:200px">Simpan PIN baru</button></div>
<h4>Perangkat</h4><p class="sm">Pilih bentuk perangkat virtual. Saat bermain game, HP/Tablet bisa diputar; setelah keluar game kembali ke bentuk semula. Laptop/PC memenuhi seluruh layar.</p>
<div class="devpick" id="devpick">${[
      ["phone", "HP"],
      ["tablet", "Tablet"],
      ["pc", "Laptop / PC"],
    ]
      .map(
        (d) =>
          `<button data-dev="${d[0]}" aria-pressed="${document.body.dataset.dev === d[0]}">${d[1]}</button>`,
      )
      .join("")}</div>
<h4>Intro INFIRO</h4><label class="sm"><input type="checkbox" id="intro_on" ${localStorage.gt_intro_on !== "0" ? "checked" : ""}> Putar intro saat startup (sekali per sesi browser)</label><button id="introplay">Putar ulang intro</button>
<p class="sm">Baterai: ${batt}% (virtual), turun 1% tiap 15 menit. <button id="chg">Isi daya</button></p></div>`;
    const res = (v) => {
      const s = $("#screen");
      return `Resolusi layar tablet: ${Math.round(s.clientWidth / (v / 320))} × ${Math.round(s.clientHeight / (v / 320))} px`;
    };
    $("#dres").textContent = res(cfg.dpi || 320);
    const set = async (k, v) => {
      cfg = (await api("settings", "PATCH", { [k]: v })).settings;
      applyCfg();
      toast("Pengaturan tersimpan");
    };
    el.onchange = safe(async (e) => {
      const i = e.target;
      if (!i.id.startsWith("s_")) return;
      const k = i.id.slice(2);
      if (k === "clockmode") {
        if (i.value === "auto") await set("clock_offset", null);
        $("#clk").hidden = i.value === "auto";
        return;
      }
      await set(
        k,
        i.type === "checkbox" ? +i.checked : k === "dpi" ? +i.value : i.value,
      );
      if (k === "language" || k === "dpi") await settingsApp(el);
    });
    el.oninput = (e) => {
      if (e.target.id === "s_dpi") {
        $("#dv").textContent = e.target.value;
        $("#dres").textContent = res(+e.target.value);
      }
    };
    el.onclick = safe(async (e) => {
      const t = e.target,
        d = t.dataset;
      if (d.wp) {
        await set("wallpaper", d.wp);
        await settingsApp(el);
      } else if (d.wf) {
        await set("wallpaper", "file:" + d.wf);
        await settingsApp(el);
      } else if (t.id === "clka") {
        const v = $("#clkv").value;
        if (!v) throw new Error("Isi tanggal dan jam");
        await set(
          "clock_offset",
          Math.ceil((new Date(v).getTime() - Date.now()) / 1000),
        );
        await settingsApp(el);
      } else if (t.dataset.dev) {
        document.body.dataset.dev = t.dataset.dev;
        try {
          localStorage.gt_device = t.dataset.dev;
        } catch (e) {}
        rot = "auto";
        applyRot();
        document
          .querySelectorAll("#devpick button")
          .forEach((b) =>
            b.setAttribute("aria-pressed", b.dataset.dev === t.dataset.dev),
          );
        toast("Perangkat: " + t.textContent);
      } else if (t.id === "intro_on") {
        try {
          localStorage.gt_intro_on = t.checked ? "1" : "0";
        } catch (e) {}
      } else if (t.id === "introplay") {
        if (window.GTIntro) GTIntro.play();
      } else if (t.id === "tpo") $("#tpf").hidden = !$("#tpf").hidden;
      else if (t.id === "tps") {
        await api("device/pin/change", "POST", {
          current: $("#tp0").value,
          pin: $("#tp1").value,
          pin2: $("#tp2").value,
        });
        $("#tp0").value = $("#tp1").value = $("#tp2").value = "";
        $("#tpf").hidden = true;
        toast("PIN tablet berhasil diganti");
      } else if (t.id === "chg") open("charge");
      else if (t.id === "wpg") {
        const r = await api("files?cat=photo");
        $("#wpgal").innerHTML = r.files.length
          ? r.files
              .map(
                (f) => `<img data-wf="${f.id}" src="${url(f.id, 1)}" alt="">`,
              )
              .join("")
          : "<small>Belum ada foto di Galeri.</small>";
      }
    });
  }
  function notesApp(el) {
    el.innerHTML = `<div class="split"><div><input id="nq" placeholder="Cari catatan…"><button id="nn">+ Baru</button><ul id="nl"></ul></div><div><input id="nt" placeholder="Judul" disabled><textarea id="nc" disabled></textarea><small id="ns">Pilih atau buat catatan</small> <button id="nd" hidden>Hapus</button></div></div>`;
    let id = null,
      tm;
    const sel = (n, li) => {
      id = n.id;
      $("#nt").value = n.title;
      $("#nc").value = n.content;
      $("#nt").disabled = $("#nc").disabled = false;
      $("#nd").hidden = false;
      document
        .querySelectorAll("#nl li")
        .forEach((x) => x.classList.toggle("sel", x === li));
    };
    const load = safe(async (keep) => {
      const r = await api("notes?q=" + encodeURIComponent($("#nq").value));
      window.__notes = r.notes;
      $("#nl").innerHTML = r.notes.length
        ? r.notes
            .map(
              (n) =>
                `<li data-id="${n.id}">${esc(n.title || "Tanpa judul")}</li>`,
            )
            .join("")
        : '<li class="empty">Belum ada catatan</li>';
      if (keep) {
        const li = $(`#nl li[data-id="${keep}"]`);
        if (li) li.classList.add("sel");
      }
    });
    const save = () => {
      clearTimeout(tm);
      $("#ns").textContent = "Menyimpan…";
      tm = setTimeout(async () => {
        try {
          await api("notes/" + id, "PATCH", {
            title: $("#nt").value,
            content: $("#nc").value,
          });
          $("#ns").textContent = "Tersimpan";
        } catch (e) {
          $("#ns").textContent = "GAGAL menyimpan";
          toast(e.message, 1);
        }
      }, 700);
    };
    el.oninput = (e) => {
      if (e.target.id === "nq") load(id);
      else if (id && (e.target.id === "nt" || e.target.id === "nc")) save();
    };
    el.onclick = safe(async (e) => {
      if (e.target.id === "nn") {
        const n = (
          await api("notes", "POST", { title: "Catatan baru", content: "" })
        ).note;
        await load(n.id);
        sel(n);
      } else if (e.target.id === "nd" && id && confirm("Hapus catatan ini?")) {
        await api("notes/" + id, "DELETE");
        id = null;
        $("#nt").value = $("#nc").value = "";
        $("#nt").disabled = $("#nc").disabled = true;
        e.target.hidden = true;
        await load();
      } else if (e.target.dataset.id) {
        const n = window.__notes.find((x) => x.id == e.target.dataset.id);
        if (n) sel(n, e.target);
      }
    });
    load();
  }
  function calcApp(el) {
    let a = "",
      op = "",
      b = "";
    const keys = [
      "C",
      "⌫",
      "÷",
      "×",
      "7",
      "8",
      "9",
      "−",
      "4",
      "5",
      "6",
      "+",
      "1",
      "2",
      "3",
      "=",
      "0",
      ".",
    ];
    el.innerHTML = `<div class="calc"><div id="cd">0</div>${keys.map((k) => `<button>${k}</button>`).join("")}</div>`;
    const show = () =>
      ($("#cd").textContent = (a + " " + op + " " + b).trim() || "0");
    const calc = () => {
      const x = +a,
        y = +b;
      if (op === "÷" && y === 0) {
        toast("Tidak dapat membagi dengan nol", 1);
        a = op = b = "";
        return false;
      }
      a = String(
        +{ "+": x + y, "−": x - y, "×": x * y, "÷": x / y }[op].toFixed(10),
      );
      op = b = "";
      return true;
    };
    el.onclick = (e) => {
      const k = e.target.textContent;
      if (e.target.tagName !== "BUTTON") return;
      if (/\d|\./.test(k)) {
        const t = op ? b : a;
        if (k === "." && t.includes(".")) return;
        op ? (b += k) : (a += k);
      } else if (k === "C") a = op = b = "";
      else if (k === "⌫") {
        if (b) b = b.slice(0, -1);
        else if (op) op = "";
        else a = a.slice(0, -1);
      } else if (k === "=") {
        if (a && op && b) calc();
      } else {
        if (!a || a === ".") return;
        if (b && !calc()) return show();
        op = k;
      }
      show();
    };
  }
  async function notifApp(el) {
    const r = (await api("notifications")).notifications;
    el.innerHTML = r.length
      ? r
          .map(
            (n) =>
              `<div class="nt ${n.read_at ? "" : "unread"}" data-id="${n.id}"><b>${esc(n.title)}</b><br>${esc(n.message)}<br><small>${esc(n.created_at)} UTC</small></div>`,
          )
          .join("")
      : "<p>Belum ada notifikasi.</p>";
    el.onclick = safe(async (e) => {
      const c = e.target.closest(".nt");
      if (c && c.classList.contains("unread")) {
        await api("notifications/" + c.dataset.id, "PATCH");
        c.classList.remove("unread");
      }
    });
  }
  async function profileApp(el) {
    const p = (await api("profile")).profile,
      u = p.user;
    me = u;
    $("#who").textContent = u.display_name;
    setAv();
    const ini = esc(
      (u.display_name || u.username || "?").trim().charAt(0).toUpperCase(),
    );
    el.innerHTML = `<div class="nprof"><div class="nhd"><div class="navw"><div class="navt">${u.avatar_ver > 0 ? `<img src="api/index.php/profile/avatar?v=${u.avatar_ver}" alt="Foto profil">` : ini}</div></div><div><h2>${esc(u.display_name)}</h2><span>@${esc(u.username)}</span><small>Terdaftar ${esc(u.created_at)} · login sebelumnya ${esc(u.last_login_at || "-")}</small><div class="nact"><label class="nup">Ganti foto<input type="file" id="pimg" accept="image/*" hidden></label>${u.avatar_ver > 0 ? '<button id="pimgdel">Hapus foto</button>' : ""}</div></div></div>
<div class="nst"><div><b>${p.games_played}</b><span>Game dimainkan</span></div><div><b>${Math.round(p.play_seconds / 60)} mnt</b><span>Waktu main</span></div><div><b>${p.achievements}</b><span>Pencapaian (${p.points} poin)</span></div><div><b>${fmt(+p.storage)}</b><span>Penyimpanan</span></div></div>
<div class="ncols"><section class="nc"><h4>Ubah profil</h4><input id="pn" value="${esc(u.display_name)}" maxlength="50" placeholder="Nama tampilan"><input id="pe" type="email" value="${esc(u.email)}" placeholder="Email"><button id="ps2" class="pri">Simpan profil</button></section>
<section class="nc"><h4>Ubah password</h4><input id="pw0" type="password" placeholder="Password saat ini" autocomplete="current-password"><input id="pw1" type="password" placeholder="Password baru (min. 8)" autocomplete="new-password"><input id="pw2" type="password" placeholder="Konfirmasi password baru" autocomplete="new-password"><button id="pp" class="pri">Ubah password</button></section></div>
<section class="nc"><h4>Riwayat login terakhir</h4><ul class="nlg">${p.logins.map((l) => `<li><i class="${l.success == 1 ? "ok" : "bad"}">${l.success == 1 ? "Berhasil" : "Gagal"}</i><span>${esc(l.attempted_at)}</span><span>${esc(String(l.user_agent).slice(0, 60))}</span></li>`).join("")}</ul></section>
<button id="lo" class="pri">Logout</button></div>`;
    el.onchange = safe(async (e) => {
      // unggah foto profil: dipotong persegi & dikecilkan 320px (JPEG) di browser, divalidasi lagi di server
      const f = e.target.id === "pimg" && e.target.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) throw new Error("Pilih file gambar");
      const bm = await createImageBitmap(f),
        q = Math.min(bm.width, bm.height),
        c = document.createElement("canvas");
      c.width = c.height = 320;
      c.getContext("2d").drawImage(
        bm,
        (bm.width - q) / 2,
        (bm.height - q) / 2,
        q,
        q,
        0,
        0,
        320,
        320,
      );
      me.avatar_ver = (
        await api("profile/avatar", "POST", {
          image: c.toDataURL("image/jpeg", 0.85),
        })
      ).avatar_ver;
      setAv();
      toast("Foto profil diperbarui");
      await profileApp(el);
    });
    el.onclick = safe(async (e) => {
      if (e.target.id === "ps2") {
        me = (
          await api("profile", "PATCH", {
            display_name: $("#pn").value,
            email: $("#pe").value,
          })
        ).user;
        toast("Profil tersimpan");
        await profileApp(el);
      } else if (e.target.id === "pp") {
        await api("profile/password", "POST", {
          current: $("#pw0").value,
          new: $("#pw1").value,
          new2: $("#pw2").value,
        });
        toast("Password diubah");
        $("#pw0").value = $("#pw1").value = $("#pw2").value = "";
      } else if (e.target.id === "pimgdel") {
        await api("profile/avatar", "DELETE");
        me.avatar_ver = 0;
        setAv();
        toast("Foto profil dihapus");
        await profileApp(el);
      } else if (e.target.id === "lo") {
        await api("auth/logout", "POST");
        await api("device/lock", "POST");
        mpStop();
        me = null;
        home();
        boot();
      }
    });
  }
  async function studioApp(el) {
    let cur = null;
    const ST = ["planning", "development", "released"];
    const list = async () => {
      cur = null;
      const r = await api("projects");
      el.innerHTML = `<button id="pn" class="pri" style="max-width:200px">+ Proyek baru</button>${r.projects.length ? r.projects.map((p) => `<div class="nt" data-open="${p.id}"><b>${esc(p.project_name)}</b> · ${esc(p.status)} · v${esc(p.latest_version || "-")} (${p.version_count} versi)<br><small>${esc(p.description)}</small><br><small>Dibuat ${esc(p.created_at)} · diperbarui ${esc(p.updated_at)}</small></div>`).join("") : "<p>Belum ada proyek. Buat proyek pertama Anda.</p>"}`;
    };
    const detail = async (id) => {
      const r = await api("projects/" + id + "/versions");
      cur = r.project;
      el.innerHTML = `<button id="sb">← Daftar proyek</button><div class="form"><input id="sn" value="${esc(cur.project_name)}" maxlength="60"><input id="sd" value="${esc(cur.description)}" maxlength="255"><select id="ss">${ST.map((s) => `<option ${cur.status === s ? "selected" : ""}>${s}</option>`).join("")}</select><textarea id="sx" placeholder="Catatan pengembangan" style="min-height:90px">${esc(cur.dev_notes)}</textarea><button id="su" class="pri" style="max-width:200px">Simpan proyek</button> <button id="sdel">Hapus proyek</button></div><h4>Versi</h4>${r.versions.length ? r.versions.map((v) => `<div class="nt"><b>v${esc(v.version_number)}</b> <small>${esc(v.created_at)}</small><br>${esc(v.notes)}<br><button data-vd="${v.id}">Hapus versi</button></div>`).join("") : '<p class="sm">Belum ada versi.</p>'}<div class="form"><input id="vn" placeholder="Nomor versi (mis. 0.1.0)" maxlength="20"><input id="vt" placeholder="Catatan rilis" maxlength="1000"><button id="va" class="pri" style="max-width:200px">Tambah versi</button></div>`;
    };
    el.onclick = safe(async (e) => {
      const t = e.target,
        d = t.dataset,
        o = t.closest("[data-open]");
      if (t.id === "pn") {
        const name = prompt("Nama proyek:");
        if (!name) return;
        await detail(
          (await api("projects", "POST", { project_name: name })).project.id,
        );
      } else if (o && !cur) await detail(o.dataset.open);
      else if (t.id === "sb") await list();
      else if (t.id === "su") {
        await api("projects/" + cur.id, "PATCH", {
          project_name: $("#sn").value,
          description: $("#sd").value,
          status: $("#ss").value,
          dev_notes: $("#sx").value,
        });
        toast("Proyek tersimpan");
        await detail(cur.id);
      } else if (
        t.id === "sdel" &&
        confirm("Hapus proyek beserta semua versinya?")
      ) {
        await api("projects/" + cur.id, "DELETE");
        toast("Proyek dihapus");
        await list();
      } else if (t.id === "va") {
        await api("projects/" + cur.id + "/versions", "POST", {
          version_number: $("#vn").value,
          notes: $("#vt").value,
        });
        toast("Versi ditambahkan");
        await detail(cur.id);
      } else if (d.vd && confirm("Hapus versi ini?")) {
        await api("projects/" + cur.id + "/versions/" + d.vd, "DELETE");
        await detail(cur.id);
      }
    });
    await list();
  }
  function showAuth(m) {
    tab(m || "login");
    $("#auth").hidden = false;
    $("#who").textContent = "-";
  }
  function start() {
    setAv();
    $("#auth").hidden = true;
    $("#who").textContent = me.display_name;
    applyCfg();
    refreshHome();
    loadWeather();
  }
  async function boot() {
    try {
      dev = await api("device");
      csrf = dev.csrf;
      window.gtBoot = "ok";
      dispatchEvent(new Event("gt:boot"));
      dev.profiles = dev.profiles || [];
      if (first) {
        first = false;
        let recent = false;
        try {
          recent = Date.now() - (+localStorage.gt_act || 0) < 180000;
        } catch (e) {}
        if (dev.unlocked && !recent) {
          await api("device/lock", "POST");
          dev.unlocked = false;
        }
      } // buka web lagi = PIN lagi; muat ulang < 3 menit setelah aktif tidak diulang (penting di HP)
      if (!dev.unlocked) return showLock(false);
      L.hidden = true;
      const r = await api("auth/me");
      csrf = r.csrf;
      me = r.user;
      cfg = r.settings || {};
      if (me) {
        $("#auth").hidden = true;
        start();
      } else return showLock(false);
      activity();
    } catch (e) {
      window.gtBoot = "fail";
      dispatchEvent(new Event("gt:boot"));
      L.hidden = false;
      L.classList.add("dim");
      setTimeout(boot, 4000);
    } // tanpa pesan error: coba lagi diam-diam
  }
  function tick() {
    const d = nowD();
    const h = d.getHours();
    $("#wsub").textContent =
      h < 11 ? "Pagi" : h < 15 ? "Siang" : h < 18 ? "Sore" : "Malam";
    $("#clock").textContent =
      $("#wtime").textContent =
      $("#lt").textContent =
        d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    $("#wdate").textContent = $("#ld").textContent = d.toLocaleDateString(
      "id-ID",
      { weekday: "short", day: "numeric", month: "long", year: "numeric" },
    );
  }
  function tab(m) {
    mode = m;
    {
      const o = $("#fsoc");
      if (o) o.hidden = m !== "login";
    }
    $("#fl").hidden = m !== "login";
    $("#fr").hidden = m === "login";
    $("#tl").classList.toggle("on", m === "login");
    $("#tr").classList.toggle("on", m !== "login");
    $("#sub").textContent = m === "login" ? "Masuk" : "Daftar";
  }
  $("#tl").onclick = () => tab("login");
  $("#tr").onclick = () => tab("reg");
  $("#af").onsubmit = safe(async (e) => {
    e.preventDefault();
    const f = $(mode === "login" ? "#fl" : "#fr"),
      d = {};
    f.querySelectorAll("input").forEach(
      (i) => (d[i.name] = i.type === "checkbox" ? i.checked : i.value),
    );
    if (mode === "login") {
      const r = await api("auth/login", "POST", d);
      csrf = r.csrf;
      $("#auth").hidden = true;
      await boot();
    } else {
      await api("auth/register", "POST", d);
      const r = await api("auth/login", "POST", {
        login: d.username,
        password: d.password,
      });
      csrf = r.csrf;
      $("#auth").hidden = true;
      toast("Akun dibuat. Buat PIN tablet Anda.");
      await boot();
    }
  });
  $("#icons").onclick = (e) => {
    const b = e.target.closest(".app");
    if (b) open(b.dataset.app);
  };
  $("#bhome").onclick = home;
  $("#wx").onclick = () => {
    cleanup();
    if (curApp === "music") mpStop();
    $("#win").hidden = true;
    $("#recent").hidden = true;
    recent = recent.filter((x) => x !== curApp);
    curApp = null;
    leaveApp();
    mpMini();
  };
  $("#wmin").onclick = home;
  $("#bback").onclick = () => {
    if (recent.length > 1) open(recent[1]);
    else home();
  };
  $("#brec").onclick = () => {
    const r = $("#recent");
    r.innerHTML = recent.length
      ? recent
          .map(
            (k) =>
              `<button class="app" data-app="${k}"><i>${icon(k)}</i>${appName(k)}</button>`,
          )
          .join("")
      : "<small>Belum ada aplikasi terbaru</small>";
    r.hidden = !r.hidden;
  };
  $("#recent").onclick = (e) => {
    const b = e.target.closest(".app");
    if (b) open(b.dataset.app);
  };
  // ---- Kunci layar (PIN di database), dim saat idle ----
  const L = $("#lock");
  let dev = { unlocked: false, profiles: [], session_user: 0 },
    pickU = null,
    hideU = null,
    pin = "",
    stage = "unlock",
    p1 = "",
    idleT,
    wakeT,
    first = true,
    newDev = false;
  const SETUP = { toString: () => T("pin_new") };
  function lockUI(msg) {
    if (msg) $("#lmsg").textContent = msg;
    $("#dots").innerHTML =
      '<i class="f"></i>'.repeat(pin.length) +
      "<i></i>".repeat(Math.max(0, 4 - pin.length));
  }
  const PADSTAGE = /^(unlock|bind|reset)/;
  function lockView(v) {
    $("#lpick").hidden = $("#lhint").hidden = v !== "pick";
    $("#lcf").hidden = true;
    $("#pad").hidden = $("#dots").hidden = v !== "pad";
    $("#lfg").hidden = v !== "forgot";
  }
  function lockLinks() {
    const h = [];
    if (stage === "unlock")
      h.push(
        '<button data-a="forgot">Lupa PIN Anda?</button>',
        '<button data-a="back">← Ganti pengguna</button>',
      );
    else if (/^bind/.test(stage))
      h.push('<button data-a="out">← Keluar dari akun ini</button>');
    else if (stage === "forgot" || /^reset/.test(stage))
      h.push('<button data-a="back">← Batal</button>');
    $("#lx").innerHTML = h.join("");
  }
  function setStage(s, msg) {
    stage = s;
    pin = p1 = "";
    lockView("pad");
    lockUI(msg);
    lockLinks();
  }
  function pickView() {
    stage = "pick";
    pickU = null;
    pin = p1 = "";
    lockView("pick");
    $("#lmsg").textContent = "Pilih pengguna untuk membuka tablet";
    $("#dots").innerHTML = "";
    $("#lpick").innerHTML =
      dev.profiles
        .map(
          (u) =>
            `<div class="lpc"><button data-u="${u.id}"><span>${u.avatar_ver > 0 ? `<img src="api/index.php/device/avatar/${u.id}?v=${u.avatar_ver}" alt="">` : esc((u.display_name || u.username || "?").trim().charAt(0).toUpperCase())}</span><b>${esc(u.display_name)}</b><small>@${esc(u.username)}</small></button><button class="lpx" data-hide="${u.id}" title="Hapus dari layar ini" aria-label="Hapus ${esc(u.display_name)} dari layar ini">×</button></div>`,
        )
        .join("") +
      '<button data-a="new"><span>+</span><b>Akun lain</b><small>Login / Register</small></button>';
    lockLinks();
  }
  function showLock(dim) {
    cleanup();
    pin = p1 = "";
    clearTimeout(idleT);
    L.hidden = false;
    L.classList.toggle("dim", !!dim);
    if (dev.session_user) {
      // sudah login dengan password (di landing/web atau di tablet): PIN akun wajib untuk membuka tablet
      pickU = {
        id: dev.session_user,
        display_name: dev.session_name || "akun Anda",
        username: dev.session_username || "",
      };
      return dev.pin_state === "none"
        ? setStage(
            "bind1",
            "Buat PIN tablet (4-6 angka) untuk akun " + pickU.display_name,
          )
        : setStage("unlock", "Masukkan PIN untuk " + pickU.display_name);
    }
    if (dev.profiles.length) return pickView();
    L.hidden = true;
    showAuth("login"); // perangkat baru: login/register bawaan tablet (cara ke-2)
  }
  // Setelah intro selesai/di-skip: pastikan layar kunci (pilih pengguna / buat PIN) tampil bila tablet masih terkunci.
  addEventListener("gt:introdone", () => {
    if (window.gtBoot === "ok" && dev && dev.unlocked === false && L.hidden)
      showLock(false);
  });
  L.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    try {
      if (b.dataset.hide) {
        hideU = dev.profiles.find((u) => String(u.id) === b.dataset.hide);
        if (hideU) {
          $("#lcn").textContent =
            hideU.display_name + " (@" + hideU.username + ")";
          $("#lcf").hidden = false;
        }
      } else if (b.dataset.cf === "no") $("#lcf").hidden = true;
      else if (b.dataset.cf === "yes") {
        const r = await api("device/profile/hide", "POST", {
          user_id: hideU.id,
        });
        $("#lcf").hidden = true;
        dev.profiles = r.profiles;
        toast(
          "@" +
            hideU.username +
            " dibersihkan dari layar PIN. Akun tetap aman.",
        );
        hideU = null;
        if (dev.profiles.length) pickView();
        else {
          L.hidden = true;
          showAuth("login");
        }
      } else if (b.dataset.u) {
        pickU = dev.profiles.find((u) => String(u.id) === b.dataset.u);
        setStage("unlock", "Masukkan PIN untuk " + pickU.display_name);
      } else if (b.dataset.a === "new") {
        L.hidden = true;
        showAuth("login");
      } else if (b.dataset.a === "out") {
        await api("auth/logout", "POST");
        await boot();
      } else if (b.dataset.a === "back") {
        if (dev.profiles.length) pickView();
        else {
          await api("auth/logout", "POST");
          await boot();
        }
      } else if (b.dataset.a === "forgot") {
        stage = "forgot";
        lockView("forgot");
        $("#lpw").value = "";
        $("#lmsg").textContent =
          "Lupa PIN: masukkan password akun " +
          (pickU.username ? "@" + pickU.username : pickU.display_name);
        lockLinks();
        $("#lpw").focus();
      } else if (b.id === "lpg") {
        await api("device/pin/forgot", "POST", {
          user_id: pickU.id,
          password: $("#lpw").value,
        });
        $("#lpw").value = "";
        setStage("reset1", "Buat PIN baru (4-6 angka)");
      }
    } catch (x) {
      toast(x.message, 1);
    }
  });
  $("#lpw").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#lpg").click();
  });
  function wake() {
    L.classList.remove("dim");
    clearTimeout(wakeT);
    if (/^(unlock|pick)$/.test(stage))
      wakeT = setTimeout(() => L.classList.add("dim"), 60000);
  } // layar kunci redup hanya jika benar-benar diam 60 dtk; setiap sentuhan menyalakan lagi
  let lastAct = 0;
  const touchAct = () => {
    try {
      localStorage.gt_act = Date.now();
    } catch (e) {}
  };
  function activity() {
    const n = Date.now();
    if (n - lastAct < 1000 && idleT) return;
    lastAct = n;
    touchAct();
    clearTimeout(idleT);
    if (L.hidden && dev.unlocked) idleT = setTimeout(lockNow, 900000);
  } // kunci setelah 15 menit tanpa input
  async function lockNow() {
    try {
      await api("device/lock", "POST");
      dev = await api("device");
      csrf = dev.csrf;
      dev.profiles = dev.profiles || [];
    } catch (e) {}
    dev.unlocked = false;
    showLock(true);
  }
  let busy = false;
  async function press(k) {
    if (!PADSTAGE.test(stage) || busy) return;
    try {
      if (/\d/.test(k)) {
        if (pin.length < 6) pin += k;
      } else if (k === "⌫") pin = pin.slice(0, -1);
      else if (k === "OK") {
        if (pin.length < 4) throw new Error("PIN minimal 4 angka");
        const v = pin;
        pin = "";
        if (/1$/.test(stage)) {
          p1 = v;
          stage = stage.replace("1", "2");
          return lockUI("Ulangi PIN yang sama untuk konfirmasi (2/2)");
        } // bind1/reset1 -> ulangi PIN
        const st = stage;
        busy = true;
        try {
          if (st === "unlock")
            await api("device/unlock", "POST", { user_id: pickU.id, pin: v });
          else
            await api(
              st === "bind2" ? "device/pin/create" : "device/pin/reset",
              "POST",
              { pin: p1, pin2: v },
            );
        } catch (e) {
          if (st !== "unlock")
            setStage(st.replace("2", "1"), e.message + ". Buat PIN dari awal.");
          throw e;
        }
        dev.unlocked = true;
        L.hidden = true;
        touchAct();
        boot();
        return;
      }
    } catch (e) {
      toast(e.message, 1);
    } finally {
      busy = false;
      lockUI();
    }
  }
  $("#pad").innerHTML = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "⌫",
    "0",
    "OK",
  ]
    .map((k) => `<button>${k}</button>`)
    .join("");
  $("#pad").onclick = (e) => {
    if (e.target.tagName === "BUTTON") press(e.target.textContent);
  };
  L.addEventListener("pointerdown", wake);
  ["pointerdown", "pointermove", "wheel", "touchstart"].forEach((ev) =>
    document.addEventListener(ev, activity, { passive: true }),
  );
  document.addEventListener("keydown", (e) => {
    if (!L.hidden && !L.classList.contains("dim")) {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Enter") press("OK");
    } else if (!L.hidden) wake();
    activity();
  });
  // ================= INFIRO shell =================
  let sideAct = "home",
    batt = 100,
    pend = null,
    pts = 0;
  const qs = { wifi: 1, bt: 0, br: 100, air: 0 };
  const fit = () =>
    $("#tablet").style.setProperty(
      "--s",
      Math.min(innerWidth / 1560, innerHeight / 1048),
    );
  fit();
  addEventListener("resize", fit);
  // ---- Jam, cuaca, Wi-Fi (mode gaming), Play Store ----
  const nowD = () => new Date(Date.now() + (cfg.clock_offset || 0) * 1000);
  const isToday = (y, m, d) => {
    const n = nowD();
    return n.getFullYear() === y && n.getMonth() === m && n.getDate() === d;
  };
  const tl = (d) =>
    new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  const CLK = {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  };
  let dlTimer = null,
    calTimer = null,
    wxPos = null,
    wifiOn = (() => {
      try {
        return localStorage.getItem("infiro_wifi") !== "0";
      } catch (e) {
        return true;
      }
    })();
  const net = () => wifiOn && !qs.air;
  function applyNet() {
    document.body.classList.toggle("gaming", net());
    $("#wfb").classList.toggle("off", !net());
    renderQS();
    loadWeather();
    if (!$("#win").hidden && $("#wt").textContent === appName("store"))
      open("store");
  }
  function setWifi(on) {
    wifiOn = on;
    try {
      localStorage.setItem("infiro_wifi", on ? "1" : "0");
    } catch (e) {}
    applyNet();
    toast(on ? "Wi-Fi aktif: mode gaming" : "Wi-Fi dimatikan");
  }
  $("#wfb").onclick = () => setWifi(!wifiOn);
  const WC = (c) =>
    c === 0
      ? "Cerah"
      : c <= 2
        ? "Berawan sebagian"
        : c === 3
          ? "Berawan"
          : c <= 48
            ? "Berkabut"
            : c <= 57
              ? "Gerimis"
              : c <= 67
                ? "Hujan"
                : c <= 77
                  ? "Salju"
                  : c <= 82
                    ? "Hujan deras"
                    : c <= 86
                      ? "Salju lebat"
                      : "Badai petir";
  async function loadWeather() {
    if (!net()) {
      $("#wtemp").textContent = "--°C";
      $("#wcond").textContent = "Offline";
      return;
    }
    if (!me) return;
    try {
      const c =
        wxPos ||
        (await new Promise((res, rej) =>
          navigator.geolocation
            ? navigator.geolocation.getCurrentPosition(
                (p) => res(p.coords),
                rej,
                { timeout: 8000 },
              )
            : rej(new Error("no geo")),
        ));
      wxPos = { latitude: c.latitude, longitude: c.longitude };
      const r = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${wxPos.latitude}&longitude=${wxPos.longitude}&current=temperature_2m,weather_code,is_day&timezone=auto`,
        ),
        j = await r.json(),
        w = j.current;
      $("#wtemp").textContent = Math.round(w.temperature_2m) + "°C";
      $("#wcond").textContent =
        WC(w.weather_code) + (w.is_day ? "" : " · malam");
    } catch (e) {
      $("#wtemp").textContent = "--°C";
      $("#wcond").textContent = "Izinkan lokasi untuk cuaca";
    }
  }
  setInterval(loadWeather, 900000);
  const boltSvg = (on) =>
    `<svg class="src ${on ? "on" : ""}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="#1e293b" stroke="${on ? "#facc15" : "#64748b"}" stroke-width="3"/><path d="M36 10L20 36h11l-3 18 16-26H33z" fill="${on ? "#facc15" : "#94a3b8"}"/></svg>`;
  const tabSvg = (on) =>
    `<svg class="dst ${on ? "on" : ""}" viewBox="0 0 64 64"><rect x="6" y="14" width="52" height="36" rx="6" fill="#0f172a" stroke="${on ? "#22d3ee" : "#64748b"}" stroke-width="3"/><rect x="11" y="19" width="42" height="26" rx="3" fill="${on ? "#0e7490" : "#1e293b"}"/><path d="M33 21l-8 12h6l-2 9 9-13h-6z" fill="${on ? "#fde047" : "#475569"}"/></svg>`;
  async function storeCall(m) {
    // jembatan window.storage (gaya artifact Claude) untuk game unggahan
    const fr = gf,
      slug = fr && fr.dataset.slug;
    if (!slug || typeof m.id !== "number") return;
    let res;
    try {
      const r = await api(
        "ugames/" + encodeURIComponent(slug) + "/store",
        "POST",
        { op: m.op, key: m.key, value: m.value, shared: !!m.shared },
      );
      res = {
        type: "infiro:st:res",
        id: m.id,
        ok: true,
        value: m.op === "list" ? r.keys : r.value,
      };
    } catch (e) {
      res = { type: "infiro:st:res", id: m.id, ok: false, error: e.message };
    }
    try {
      fr.contentWindow.postMessage(res, "*");
    } catch (e2) {}
  }
  const AVDEF = $("#av").innerHTML;
  function setAv() {
    const a = $("#av");
    if (a)
      a.innerHTML =
        me && me.avatar_ver > 0
          ? `<img src="api/index.php/profile/avatar?v=${me.avatar_ver}" alt="">`
          : AVDEF;
  }
  function enterGame() {
    $("#ui").classList.add("gamemode");
    $("#gnav").hidden = false;
    requestAnimationFrame(fitGame);
  }
  const smallTouch =
    matchMedia("(pointer:coarse)").matches &&
    Math.min(screen.width, screen.height) < 1000;
  const autoRotMode = () =>
    smallTouch && matchMedia("(orientation:portrait)").matches
      ? "port"
      : "auto"; // HP/tablet kecil tegak = bingkai tablet potret
  function leaveGame() {
    $("#ui").classList.remove("gamemode");
    $("#gnav").hidden = !$("#ui").classList.contains("appfull");
    if (rot !== autoRotMode()) {
      rot = autoRotMode();
      applyRot();
    }
  } // kembali ke bentuk perangkat semula (tablet = landscape)
  // Layar game "penuh": game dirender pada lebar logis perangkat lalu diskalakan memenuhi area di atas navigasi (tanpa scrollbar/terpotong).
  function fitGame() {
    if (!gf || !$("#ui").classList.contains("gamemode")) return;
    const a = $("#wb"),
      w = a.clientWidth,
      h = a.clientHeight;
    if (!w || !h) return;
    const d = document.body.dataset.dev;
    if (d === "pc") {
      gf.style.width = w + "px";
      gf.style.height = h + "px";
      gf.style.transform = "none";
      return;
    }
    const L = d === "phone" ? [900, 412] : [1280, 800],
      W = w >= h ? L[0] : L[1];
    gf.style.width = W + "px";
    gf.style.height = Math.round((h * W) / w) + "px";
    gf.style.transform = "scale(" + w / W + ")";
  }
  if (window.ResizeObserver) new ResizeObserver(fitGame).observe($("#wb"));
  addEventListener("resize", fitGame);
  let rot = autoRotMode();
  function applyRot() {
    document.body.classList.toggle("rot-land", rot === "land");
    document.body.classList.toggle("rot-port", rot === "port");
    requestAnimationFrame(fitGame);
  }
  $("#ghome").onclick = () => home();
  $("#gback").onclick = () => {
    if ($("#ui").classList.contains("gamemode")) {
      sideAct = "games";
      renderSide();
      open("games");
    } else $("#bback").onclick();
  };
  $("#grec").onclick = () => $("#brec").onclick();
  $("#grot").onclick = () => {
    const t = $("#tablet");
    rot = t.offsetHeight > t.offsetWidth ? "land" : "port";
    applyRot();
  };
  $("#gfs").onclick = () => {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen)
      el.requestFullscreen().catch(() =>
        toast("Layar penuh tidak didukung", 1),
      );
    else toast("Layar penuh tidak didukung browser ini", 1);
  };
  if (!document.documentElement.requestFullscreen) $("#gfs").hidden = true;
  applyRot();
  const reRot = () => {
    if (
      !$("#ui").classList.contains("gamemode") &&
      rot !== "land" &&
      rot !== autoRotMode()
    ) {
      rot = autoRotMode();
      applyRot();
    }
  };
  addEventListener("resize", reRot);
  addEventListener("orientationchange", () => setTimeout(reRot, 250));
  document.body.classList.add(
    window.matchMedia && window.matchMedia("(pointer:coarse)").matches
      ? "touch-dev"
      : "desk-dev",
  );
  let lsq = {},
    lst = null;
  function queueLs(m) {
    // simpan localStorage game unggahan ke server (digabung tiap 400 ms)
    if (typeof m.key !== "string" || !gf || !gf.dataset.slug) return;
    lsq[m.key.slice(0, 128)] =
      m.value === null ? null : String(m.value).slice(0, 65536);
    const slug = gf.dataset.slug;
    clearTimeout(lst);
    lst = setTimeout(async () => {
      const items = lsq;
      lsq = {};
      try {
        await api("ugames/" + encodeURIComponent(slug) + "/storage", "POST", {
          items,
        });
      } catch (e) {
        toast("Gagal menyimpan data game: " + e.message, 1);
      }
    }, 400);
  }
  const GENRES = [
    "Adventure",
    "Shooter",
    "RPG",
    "Puzzle",
    "Arcade",
    "Racing",
    "Strategy",
    "Lainnya",
  ];
  function genArt(n) {
    let h = 0;
    for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return `<svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice"><rect width="200" height="260" fill="hsl(${h},60%,28%)"/><circle cx="150" cy="60" r="60" fill="hsl(${(h + 40) % 360},70%,45%)" opacity=".6"/><circle cx="40" cy="220" r="70" fill="hsl(${(h + 300) % 360},65%,40%)" opacity=".6"/><text x="100" y="150" font-size="80" font-weight="800" fill="#fff" text-anchor="middle" font-family="system-ui,sans-serif">${esc((n[0] || "?").toUpperCase())}</text></svg>`;
  }
  const artFor = (g) =>
    g.kind === "upload"
      ? g.has_cover > 0
        ? `<img src="api/index.php/ugames/${encodeURIComponent(g.slug)}/cover" alt="">`
        : genArt(g.name)
      : art(g.slug);
  async function postForm(path, fd) {
    let r, j;
    try {
      r = await fetch("api/index.php/" + path, {
        method: "POST",
        credentials: "same-origin",
        headers: { "X-CSRF-Token": csrf },
        body: fd,
      });
      j = await r.json();
    } catch (e) {
      throw new Error("Koneksi terputus atau respons tidak valid");
    }
    if (!r.ok) throw new Error(j.error || "Gagal mengunggah");
    return j;
  }
  async function storeApp(el) {
    if (!net()) {
      el.innerHTML =
        '<div class="off"><svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"><path d="M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0M12 20h.01M3 3l18 18"/></svg><h3>Tidak ada koneksi</h3><p>Play Store hanya dapat dibuka saat Wi-Fi aktif (mode gaming).</p><button class="go" id="stw">Aktifkan Wi-Fi</button></div>';
      el.onclick = (e) => {
        if (e.target.id === "stw") setWifi(true);
      };
      return;
    }
    let games = (await api("store")).games,
      q = "",
      cur = null;
    const card = (g) =>
      `<div class="sc" data-s="${esc(g.slug)}"><div class="si">${artFor(g)}</div><b>${esc(g.name)}</b><small>${esc(g.genre)} · ${esc(g.dev)}</small><span class="st">${g.installed > 0 ? "Terpasang" : "Unduh"}</span></div>`;
    const grid = () =>
      games
        .filter((g) => g.name.toLowerCase().includes(q.toLowerCase()))
        .map(card)
        .join("") || "<p>Tidak ada game.</p>";
    const list = () => {
      cur = null;
      el.innerHTML = `<div class="sh"><b class="sl">Play Store</b><input id="sq" placeholder="Cari game..." value="${esc(q)}"><button class="go" id="sup">+ Unggah Game</button></div><div class="sg" id="sgl">${grid()}</div>`;
    };
    const own = (g) =>
      g.kind === "upload" && g.mine > 0
        ? `<button data-rm="${esc(g.slug)}">Hapus dari Play Store</button>`
        : "";
    const acts = (g) =>
      g.installed > 0
        ? `<button class="go2" data-play="${esc(g.slug)}">Mainkan</button><button data-un="${esc(g.slug)}">Copot</button>${own(g)}`
        : `<button data-get="${esc(g.slug)}">Unduh</button>${own(g)}`;
    const detail = (g) => {
      cur = g;
      el.innerHTML = `<button id="sbk">← Kembali</button><div class="sd"><div class="dli" id="dli"><div class="ico">${artFor(g)}</div><svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="#ffffff30" stroke-width="5"/><circle id="rg" cx="50" cy="50" r="46" fill="none" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="${g.installed > 0 ? 0 : 289}" transform="rotate(-90 50 50)"/></svg></div><div><h2>${esc(g.name)}</h2><small>${esc(g.genre)} · ${esc(g.dev)} · ${g.kind === "upload" ? fmt(+g.size_bytes) : "Bawaan"}</small><p>${esc(g.description)}</p><div id="sact" class="gb">${acts(g)}</div><div id="pct" class="pct"></div></div></div>`;
    };
    const uploadForm = () => {
      el.innerHTML = `<button id="sbk">← Kembali</button><h3>Unggah Game</h3><div class="form"><input id="un" maxlength="40" placeholder="Nama game"><select id="ug">${GENRES.map((x) => `<option>${x}</option>`).join("")}</select><input id="ud" maxlength="200" placeholder="Deskripsi singkat"><label>File game (.html, maks 5 MB) <input type="file" id="uf" accept=".html,.htm,text/html"></label><label>Gambar sampul (opsional, PNG/JPG/WEBP maks 1 MB) <input type="file" id="uc" accept="image/png,image/jpeg,image/webp"></label><button class="go" id="usub">Unggah ke Play Store</button><p class="sm">Game akan muncul di Play Store dan harus diunduh sebelum dimainkan.</p></div>`;
    };
    const reload = async () => {
      games = (await api("store")).games;
    };
    const download = (g) => {
      let p = 0;
      const rg = $("#rg"),
        pc = $("#pct");
      $("#sact").innerHTML = '<button data-cancel="1">Batal</button>';
      $("#dli").classList.add("busy");
      dlTimer = setInterval(async () => {
        if (!net()) {
          pc.textContent = Math.floor(p) + "% · Menunggu jaringan…";
          return;
        }
        p = Math.min(100, p + 1 + Math.random() * 2.4);
        rg.style.strokeDashoffset = 289 * (1 - p / 100);
        pc.textContent = Math.floor(p) + "%";
        if (p >= 100) {
          clearInterval(dlTimer);
          dlTimer = null;
          try {
            await api("store/" + g.slug + "/install", "POST");
            g.installed = 1;
            $("#dli").classList.remove("busy");
            pc.textContent = "100% · Selesai diunduh";
            $("#sact").innerHTML =
              `<button class="go2" data-play="${esc(g.slug)}">Mainkan</button><button data-later="1">Nanti</button>`;
            snd(900, 0.15);
          } catch (e) {
            toast(e.message, 1);
            detail(g);
          }
        }
      }, 110);
    };
    el.onclick = safe(async (e) => {
      const t = e.target,
        d = t.dataset,
        c = t.closest(".sc");
      if (c) detail(games.find((g) => g.slug === c.dataset.s));
      else if (t.id === "sbk") {
        clearInterval(dlTimer);
        dlTimer = null;
        await reload();
        list();
      } else if (t.id === "sup") uploadForm();
      else if (d.get) download(games.find((g) => g.slug === d.get));
      else if (d.cancel) {
        clearInterval(dlTimer);
        dlTimer = null;
        detail(cur);
      } else if (d.later) {
        await reload();
        list();
      } else if (d.play) {
        pend = d.play;
        sideAct = "games";
        renderSide();
        open("games");
      } else if (
        d.un &&
        confirm("Copot game ini dari tablet? Progres tetap tersimpan.")
      ) {
        await api("store/" + d.un + "/install", "DELETE");
        await reload();
        detail(games.find((g) => g.slug === d.un));
        toast("Game dicopot");
      } else if (
        d.rm &&
        confirm(
          "Hapus game ini dari Play Store? Semua pengguna akan kehilangannya.",
        )
      ) {
        await api("store/" + d.rm, "DELETE");
        await reload();
        list();
        toast("Game dihapus");
      } else if (t.id === "usub") {
        const nm = $("#un").value.trim(),
          gf0 = $("#uf").files[0],
          cv = $("#uc").files[0];
        if (!nm) throw new Error("Nama game wajib diisi");
        if (!gf0) throw new Error("Pilih file game (.html)");
        const fd = new FormData();
        fd.append("name", nm);
        fd.append("genre", $("#ug").value);
        fd.append("description", $("#ud").value);
        fd.append("game", gf0);
        if (cv) fd.append("cover", cv);
        t.disabled = true;
        try {
          await postForm("store/upload", fd);
        } finally {
          t.disabled = false;
        }
        toast("Game diunggah ke Play Store");
        await reload();
        list();
      }
    });
    el.oninput = (e) => {
      if (e.target.id === "sq") {
        q = e.target.value;
        $("#sgl").innerHTML = grid();
      }
    };
    list();
  }
  let lang = (() => {
    try {
      return localStorage.getItem("infiro_lang") || "id";
    } catch (e) {
      return "id";
    }
  })();
  const LI = { id: 0, en: 1, ar: 2, ja: 3, zh: 4 };
  const D = {
    // [Indonesia, English, العربية, 日本語, 中文]
    home: ["Beranda", "Home", "الرئيسية", "ホーム", "主页"],
    games: ["Game", "Games", "الألعاب", "ゲーム", "游戏"],
    apps: ["Aplikasi", "Apps", "التطبيقات", "アプリ", "应用"],
    files: ["File", "Files", "الملفات", "ファイル", "文件"],
    gallery: ["Galeri", "Gallery", "المعرض", "ギャラリー", "相册"],
    camera: ["Kamera", "Camera", "الكاميرا", "カメラ", "相机"],
    settings: ["Pengaturan", "Settings", "الإعدادات", "設定", "设置"],
    search: [
      "Cari aplikasi, game, atau file...",
      "Search apps, games, or files...",
      "ابحث عن التطبيقات أو الألعاب أو الملفات...",
      "アプリ、ゲーム、ファイルを検索...",
      "搜索应用、游戏或文件...",
    ],
    notif: ["Notifikasi", "Notifications", "الإشعارات", "通知", "通知"],
    seeall: ["Lihat Semua", "See all", "عرض الكل", "すべて表示", "查看全部"],
    cont: [
      "Lanjut Bermain",
      "Continue Playing",
      "تابع اللعب",
      "プレイを続ける",
      "继续游戏",
    ],
    qs: [
      "Pengaturan Cepat",
      "Quick Settings",
      "إعدادات سريعة",
      "クイック設定",
      "快速设置",
    ],
    wifi: ["Wi-Fi", "Wi-Fi", "واي فاي", "Wi-Fi", "Wi-Fi"],
    bt: ["Bluetooth", "Bluetooth", "بلوتوث", "Bluetooth", "蓝牙"],
    br: ["Kecerahan", "Brightness", "السطوع", "明るさ", "亮度"],
    vol: ["Volume", "Volume", "الصوت", "音量", "音量"],
    air: [
      "Mode Pesawat",
      "Airplane Mode",
      "وضع الطيران",
      "機内モード",
      "飞行模式",
    ],
    bs: [
      "Hemat Baterai",
      "Battery Saver",
      "توفير البطارية",
      "バッテリーセーバー",
      "省电模式",
    ],
    lvl: ["Level", "Level", "المستوى", "レベル", "等级"],
    pin: [
      "Masukkan PIN",
      "Enter PIN",
      "أدخل الرمز السري",
      "PINを入力",
      "输入PIN",
    ],
    pin_new: [
      "Buat PIN kunci layar (4-6 angka)",
      "Create a screen lock PIN (4-6 digits)",
      "أنشئ رمزًا سريًا للقفل (4-6 أرقام)",
      "画面ロックのPINを作成(4〜6桁)",
      "创建锁屏PIN(4-6位数字)",
    ],
    pin_again: [
      "Ulangi PIN",
      "Repeat PIN",
      "أعد إدخال الرمز",
      "PINを再入力",
      "重复PIN",
    ],
    wake: [
      "Sentuh layar untuk membangunkan",
      "Touch the screen to wake",
      "المس الشاشة للتنشيط",
      "画面をタッチして起動",
      "触摸屏幕唤醒",
    ],
    notes: ["Catatan", "Notes", "الملاحظات", "メモ", "便签"],
    calc: ["Kalkulator", "Calculator", "الآلة الحاسبة", "電卓", "计算器"],
    profile: ["Profil", "Profile", "الملف الشخصي", "プロフィール", "个人资料"],
    fm: [
      "Manajer File",
      "File Manager",
      "مدير الملفات",
      "ファイル管理",
      "文件管理",
    ],
    music: ["Musik", "Music", "الموسيقى", "ミュージック", "音乐"],
    calendar: ["Kalender", "Calendar", "التقويم", "カレンダー", "日历"],
    library: [
      "Pustaka Game",
      "Game Library",
      "مكتبة الألعاب",
      "ゲームライブラリ",
      "游戏库",
    ],
    saves: [
      "Manajer Save",
      "Save Manager",
      "مدير الحفظ",
      "セーブ管理",
      "存档管理",
    ],
    achv: ["Pencapaian", "Achievements", "الإنجازات", "実績", "成就"],
    board: [
      "Papan Peringkat",
      "Leaderboard",
      "لوحة المتصدرين",
      "ランキング",
      "排行榜",
    ],
    studio: [
      "Studio Game",
      "Game Studio",
      "استوديو الألعاب",
      "ゲームスタジオ",
      "游戏工作室",
    ],
    video: ["Video", "Video", "الفيديو", "ビデオ", "视频"],
    store: ["Play Store", "Play Store", "متجر Play", "Playストア", "Play 商店"],
    charge: ["Pengisian Daya", "Charging", "الشحن", "充電", "充电"],
  };
  const T = (k) => (D[k] || [k])[LI[lang] ?? 0] ?? k;
  const appName = (k) => T({ files: "fm", games: "library" }[k] || k);
  function renderDock() {
    $("#dapps").innerHTML = [
      "camera",
      "gallery",
      "files",
      "music",
      "store",
      "video",
      "settings",
    ]
      .map(
        (k) =>
          `<button class="da" data-app="${k}" title="${appName(k)}">${icon(k)}</button>`,
      )
      .join("");
  }
  function applyLang() {
    try {
      localStorage.setItem("infiro_lang", lang);
    } catch (e) {}
    const ui = $("#ui");
    ui.dir = lang === "ar" ? "rtl" : "ltr";
    ui.lang = lang;
    renderSide();
    renderQS();
    renderIcons();
    renderDock();
    $("#ctl").textContent = T("cont");
    $("#qh").textContent = T("qs");
    $("#lh").textContent = T("wake");
    refreshHome();
  }

  const SIDE = [
    ["Beranda", "home", "M4 11l8-7 8 7v9H4zM10 20v-6h4v6"],
    [
      "Game",
      "games",
      "M6 9h12a3 3 0 013 3v3a2 2 0 01-3.5 1.3L15 14H9l-2.5 2.3A2 2 0 013 15v-3a3 3 0 013-3z",
    ],
    ["Aplikasi", "apps", "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"],
    ["File", "files", "M3 6h7l2 2h9v11H3z"],
    ["Galeri", "gallery", "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4"],
    [
      "Kamera",
      "camera",
      "M4 8h4l2-3h4l2 3h4v11H4zM12 11a3 3 0 100 6 3 3 0 000-6z",
    ],
    [
      "Pengaturan",
      "settings",
      "M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
    ],
  ];
  function renderSide() {
    $("#side").innerHTML = SIDE.map(
      ([l, k, p]) =>
        `<button class="${k === sideAct ? "on" : ""}" data-s="${k}"><svg viewBox="0 0 24 24"><path d="${p}"/></svg>${T(k)}</button>`,
    ).join("");
    $("#q").placeholder = T("search");
  }
  $("#side").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.s;
    if (k === "home" || k === "apps") {
      home();
      sideAct = k;
      renderSide();
    } else {
      open(k);
      sideAct = k;
      renderSide();
    }
  };
  $("#dock").addEventListener("click", (e) => {
    const b = e.target.closest("[data-app]");
    if (b) open(b.dataset.app);
  });
  $("#q").oninput = (e) => {
    const v = e.target.value.toLowerCase();
    document
      .querySelectorAll("#icons .app")
      .forEach(
        (b) =>
          (b.style.display = b.textContent.toLowerCase().includes(v)
            ? ""
            : "none"),
      );
  };
  function battUI() {
    $("#bpct").textContent = batt + "%";
    $("#bfill").setAttribute("width", (21 * batt) / 100);
    $("#bfill").setAttribute("fill", batt < 20 ? "#ef4444" : "#34d399");
  }
  setInterval(() => {
    batt = Math.max(0, batt - 1);
    battUI();
    if (batt === 0) {
      toast("Baterai habis! Sambungkan kabel untuk mengisi daya.", 1);
      if (me && L.hidden) open("charge");
    }
  }, 900000);
  $("#batt").onclick = () => open("charge");
  const QS = [
    [
      "wifi",
      "Wi-Fi",
      "M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0M12 20h.01",
    ],
    ["bt", "Bluetooth", "M7 7l10 10-5 4V3l5 4L7 17"],
    [
      "br",
      "Brightness",
      "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3",
    ],
    ["vol", "Volume", "M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 010 6"],
    [
      "air",
      "Airplane Mode",
      "M21 16v-2l-8-5V3.5a1.5 1.5 0 00-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z",
    ],
    ["bs", "Battery Saver", "M5 19c8 0 14-6 14-14C11 5 5 11 5 19zM5 19L14 10"],
  ];
  function renderQS() {
    const on = {
      wifi: net(),
      bt: qs.bt && !qs.air,
      br: 1,
      vol: cfg.sound_enabled != 0,
      air: qs.air,
      bs: cfg.animation_enabled == 0,
    };
    $("#qs").innerHTML = QS.map(
      ([k, l, p]) =>
        `<button class="${on[k] ? "on" : ""}" data-q="${k}"><svg viewBox="0 0 24 24"><path d="${p}"/></svg>${T(k)}</button>`,
    ).join("");
  }
  $("#qs").onclick = safe(async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.q;
    if (k === "br") {
      qs.br = qs.br === 100 ? 70 : qs.br === 70 ? 40 : 100;
      $("#dimv").style.opacity = (100 - qs.br) / 130;
    } else if (k === "vol")
      cfg = (
        await api("settings", "PATCH", {
          sound_enabled: cfg.sound_enabled == 0 ? 1 : 0,
        })
      ).settings;
    else if (k === "bs")
      cfg = (
        await api("settings", "PATCH", {
          animation_enabled: cfg.animation_enabled == 0 ? 1 : 0,
        })
      ).settings;
    else if (k === "wifi") {
      setWifi(!wifiOn);
      return;
    } else {
      qs[k] = qs[k] ? 0 : 1;
      if (k === "air") applyNet();
    }
    applyCfg();
  });
  function art(s) {
    const W =
        '<svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid slice">',
      R = (x, y, w, h, c) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
    if (s === "pixel-quest")
      return (
        W +
        R(0, 0, 200, 260, "#14336b") +
        R(0, 150, 200, 110, "#1d4ed8") +
        [
          [20, 30, 40, 10],
          [30, 22, 22, 8],
          [130, 55, 36, 9],
        ]
          .map((a) => R(...a, "#bfdbfe"))
          .join("") +
        R(0, 190, 200, 70, "#4a3426") +
        R(0, 190, 200, 12, "#22c55e") +
        [
          [10, 212, 30, 12],
          [60, 212, 30, 12],
          [110, 212, 30, 12],
          [160, 212, 30, 12],
          [35, 232, 30, 12],
          [85, 232, 30, 12],
          [135, 232, 30, 12],
        ]
          .map((a) => R(...a, "#6b4a36"))
          .join("") +
        [
          [60, 130],
          [85, 115],
          [110, 130],
        ]
          .map((a) => R(a[0], a[1], 12, 12, "#facc15"))
          .join("") +
        R(30, 158, 26, 32, "#22d3ee") +
        R(38, 168, 5, 5, "#0b1020") +
        R(47, 168, 5, 5, "#0b1020") +
        '<path d="M120 190l8-18 8 18 8-18 8 18z" fill="#ef4444"/>' +
        R(172, 150, 14, 40, "#22c55e") +
        "</svg>"
      );
    if (s === "space-defender")
      return (
        W +
        R(0, 0, 200, 260, "#050816") +
        [
          [20, 20],
          [60, 70],
          [150, 30],
          [170, 120],
          [30, 150],
          [110, 100],
          [90, 40],
        ]
          .map((a) => `<circle cx="${a[0]}" cy="${a[1]}" r="1.6" fill="#fff"/>`)
          .join("") +
        '<circle cx="150" cy="70" r="34" fill="#7c3aed"/><circle cx="140" cy="60" r="30" fill="#a78bfa" opacity=".45"/>' +
        [30, 70, 110, 150]
          .map(
            (x) =>
              R(x, 110, 26, 16, "#5be39a") +
              R(x + 5, 116, 4, 4, "#050816") +
              R(x + 17, 116, 4, 4, "#050816"),
          )
          .join("") +
        '<path d="M100 215l-20 34h40z" fill="#4dd0ff"/><path d="M92 249l8 10 8-10z" fill="#f97316"/>' +
        [
          [100, 170],
          [100, 190],
          [60, 140],
        ]
          .map((a) => R(a[0] - 1.5, a[1], 3, 12, "#ffd43b"))
          .join("") +
        "</svg>"
      );
    if (s === "dungeon-explorer")
      return (
        W +
        R(0, 0, 200, 260, "#1c1917") +
        [0, 1, 2, 3, 4, 5, 6, 7]
          .map((r) =>
            [0, 1, 2, 3]
              .map((c) =>
                R(
                  c * 52 + (r % 2 ? -26 : 0) + 2,
                  r * 34 + 2,
                  48,
                  30,
                  "#292524",
                ),
              )
              .join(""),
          )
          .join("") +
        '<path d="M40 100c-10-14 0-26 6-34 2 10 14 16 8 34a10 10 0 01-14 0z" fill="#f97316"/><path d="M44 98c-4-6 0-10 2-14 1 4 6 6 3 14z" fill="#fde047"/>' +
        R(42, 104, 6, 30, "#78350f") +
        '<rect x="112" y="110" width="56" height="100" rx="28" fill="#78350f"/><rect x="122" y="124" width="36" height="86" rx="18" fill="#451a03"/><circle cx="150" cy="170" r="3" fill="#facc15"/>' +
        R(30, 200, 30, 36, "#94a3b8") +
        R(36, 190, 18, 14, "#cbd5e1") +
        R(40, 195, 10, 3, "#0f172a") +
        '<circle cx="80" cy="228" r="6" fill="none" stroke="#facc15" stroke-width="3"/><path d="M86 228h18v6" stroke="#facc15" stroke-width="3" fill="none"/></svg>'
      );
    const C = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"]; // puzzle-blocks
    return (
      W +
      R(0, 0, 200, 260, "#1e1b4b") +
      [
        [1, 1, 0],
        [2, 1, 0],
        [3, 1, 0],
        [2, 2, 0],
        [0, 4, 1],
        [0, 5, 1],
        [1, 5, 1],
        [4, 3, 2],
        [4, 4, 2],
        [4, 5, 2],
        [3, 5, 2],
        [2, 6, 3],
        [3, 6, 3],
        [1, 3, 4],
        [1, 2, 4],
      ]
        .map(([x, y, c]) => R(20 + x * 32, 40 + y * 32, 30, 30, C[c]))
        .join("") +
      "</svg>"
    );
  }
  function drag(c) {
    let d = 0,
      x = 0,
      s = 0;
    c.onpointerdown = (e) => {
      if (e.pointerType !== "mouse" || e.target.closest("button")) return;
      d = 1;
      x = e.clientX;
      s = c.scrollLeft;
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove = (e) => {
      if (d)
        c.scrollLeft =
          s -
          (e.clientX - x) /
            (parseFloat($("#tablet").style.getPropertyValue("--z")) || 1);
    };
    c.onpointerup = c.onpointercancel = () => (d = 0);
  }
  async function refreshHome() {
    if (!me) return;
    try {
      const [a, g, n] = await Promise.all([
        api("achievements"),
        api("games"),
        api("notifications"),
      ]);
      pts = a.points;
      const xp = pts % 50;
      $("#pname").textContent = me.display_name;
      $("#plv").textContent = T("lvl") + " " + (1 + Math.floor(pts / 50));
      $("#pxp").style.width = xp * 2 + "%";
      $("#pxt").textContent = xp + " / 50 XP";
      const rec =
        g.games
          .filter((x) => x.last_played_at)
          .sort((p, q) =>
            q.last_played_at.localeCompare(p.last_played_at),
          )[0] || g.games[0];
      if (rec) {
        $("#cart").innerHTML = artFor(rec);
        $("#cname").textContent = rec.name;
        $("#cont").dataset.slug = rec.status === "active" ? rec.slug : "";
      } else {
        $("#cart").innerHTML = "";
        $("#cname").textContent = "Play Store";
        $("#cont").dataset.slug = "";
      }
      const items = n.notifications
        .slice(0, 3)
        .map(
          (x) =>
            `<div class="ni ${x.read_at ? "" : "u"}"><i></i><div><b>${esc(x.title)}</b><small>${esc(x.message)}</small></div></div>`,
        )
        .join("");
      $("#nf").innerHTML =
        `<div class="nh"><b>${T("notif")}</b><a id="nall">${T("seeall")} ›</a></div>` +
        (items || "<small>Belum ada notifikasi</small>");
    } catch (e) {}
  }
  $("#cont").onclick = () => {
    const s = $("#cont").dataset.slug;
    if (s) pend = s;
    open("games");
    sideAct = "games";
    renderSide();
  };
  $("#nf").onclick = (e) => {
    if (e.target.id === "nall") open("notif");
  };
  function chargeApp(el) {
    const N = 4,
      rot = (m) => ((m << 1) | (m >> 3)) & 15,
      bits = { "1,0": 2, "-1,0": 8, "0,1": 4, "0,-1": 1 };
    const dfs = (x, y, p) => {
      if (x === N - 1 && y === N - 1) return p;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ].sort(() => Math.random() - 0.5)) {
        const a = x + dx,
          b = y + dy;
        if (
          a < 0 ||
          b < 0 ||
          a >= N ||
          b >= N ||
          p.some((q) => q[0] === a && q[1] === b)
        )
          continue;
        const r = dfs(a, b, [...p, [a, b]]);
        if (r) return r;
      }
      return null;
    };
    const path = dfs(0, 0, [[0, 0]]),
      g = Array.from({ length: N }, () =>
        Array.from(
          { length: N },
          () => [5, 10, 3, 6, 12, 9, 7, 11, 13, 14][(Math.random() * 10) | 0],
        ),
      );
    path.forEach(([x, y], i) => {
      let m = 0;
      if (i === 0) m |= 8;
      if (i === path.length - 1) m |= 2;
      if (i > 0) m |= bits[path[i - 1][0] - x + "," + (path[i - 1][1] - y)];
      if (i < path.length - 1)
        m |= bits[path[i + 1][0] - x + "," + (path[i + 1][1] - y)];
      g[y][x] = m;
    });
    g.forEach((r) =>
      r.forEach((m, x) => {
        for (let k = (Math.random() * 4) | 0; k > 0; k--) m = rot(m);
        r[x] = m;
      }),
    );
    const flow = () => {
      const on = new Set();
      if (!(g[0][0] & 8)) return on;
      const q = [[0, 0]];
      on.add("0,0");
      while (q.length) {
        const [x, y] = q.pop();
        for (const [dx, dy, b, o] of [
          [1, 0, 2, 8],
          [-1, 0, 8, 2],
          [0, 1, 4, 1],
          [0, -1, 1, 4],
        ]) {
          const a = x + dx,
            c = y + dy;
          if (
            a < 0 ||
            c < 0 ||
            a >= N ||
            c >= N ||
            !(g[y][x] & b) ||
            !(g[c][a] & o) ||
            on.has(a + "," + c)
          )
            continue;
          on.add(a + "," + c);
          q.push([a, c]);
        }
      }
      return on;
    };
    let done = false;
    const draw = () => {
      const on = flow(),
        won = on.has(N - 1 + "," + (N - 1)) && g[N - 1][N - 1] & 2;
      el.innerHTML = `<p>Putar kabel (klik kotak) agar arus tersambung dari <b>pojok kiri atas</b> ke <b>pojok kanan bawah</b>. Baterai: ${batt}%</p><div class="chg">${boltSvg(on.has("0,0"))}<div class="cg4">${g
        .map((r, y) =>
          r
            .map((m, x) => {
              const c = on.has(x + "," + y) ? "#22d3ee" : "#94a3b8";
              return `<button data-x="${x}" data-y="${y}"><svg viewBox="0 0 40 40">${[
                [1, "M20 20V0"],
                [2, "M20 20H40"],
                [4, "M20 20V40"],
                [8, "M20 20H0"],
              ]
                .filter(([b]) => m & b)
                .map(
                  ([, d]) =>
                    `<path d="${d}" stroke="${c}" stroke-width="7" stroke-linecap="round"/>`,
                )
                .join(
                  "",
                )}<circle cx="20" cy="20" r="6" fill="${c}"/></svg></button>`;
            })
            .join(""),
        )
        .join(
          "",
        )}</div>${tabSvg(!!won)}</div>${won ? "<p>Terhubung! Baterai terisi 100%.</p>" : ""}<p><button id="crs">Acak ulang kabel</button></p>`;
      if (won) {
        done = true;
        batt = 100;
        battUI();
        toast("Baterai terisi 100%");
        setTimeout(() => {
          if ($("#wt").textContent === appName("charge")) home();
        }, 1300);
      }
    };
    el.onclick = (e) => {
      if (e.target.id === "crs") return chargeApp(el);
      const b = e.target.closest("button[data-x]");
      if (!b || done) return;
      const x = +b.dataset.x,
        y = +b.dataset.y;
      g[y][x] = rot(g[y][x]);
      draw();
    };
    draw();
  }
  applyLang();
  applyNet();
  setInterval(remind, 60000);
  // Jembatan untuk INFIRO Play Store (assets/js/infiro-store.js): os.js berada di dalam IIFE sehingga helper-nya tidak global.
  window.GT = {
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
    user: () => me,
    playLater: (slug) => {
      pend = slug;
      sideAct = "games";
      renderSide();
    },
  };
  // Akun cepat tanpa password (layar login tablet)
  let qp = "";
  document.querySelectorAll("#af .soc button").forEach(
    (b) =>
      (b.onclick = () => {
        qp = b.dataset.p;
        $("#af .qk").hidden = false;
        $("#af .qk input").focus();
      }),
  );
  const quickIn = safe(async () => {
    const r = await api("auth/quick", "POST", {
      provider: qp,
      email: $("#af .qk input").value,
    });
    csrf = r.csrf;
    me = r.user;
    await boot();
    toast("Selamat datang, " + me.display_name);
  });
  $("#af .qk button").onclick = quickIn;
  $("#af .qk input").onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      quickIn();
    }
  };
  renderIcons();
  tick();
  setInterval(tick, 20000);
  boot();
})();
