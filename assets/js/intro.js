/* INFIRO x GameTab OS - cinematic boot intro. Overlay murni visual: PIN, login & sesi tetap ditangani os.js/PHP di bawahnya. */
(() => {
  "use strict";
  const root = document.getElementById("intro");
  if (!root) return;
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const P = { vol: 0.7, mute: false, voice: true, sfx: true };
  try {
    Object.assign(
      P,
      JSON.parse(localStorage.getItem("gt_intro_prefs") || "{}"),
    );
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem("gt_intro_prefs", JSON.stringify(P));
    } catch (e) {}
  };
  const LINES = [
    "System awakening...",
    "Welcome, Master.",
    "Initializing your virtual environment.",
    "INFIRO core activated.",
    "All systems are online.",
    "Your digital universe is ready. Enjoy your experience, Master.",
  ];
  let ac,
    mg,
    sg,
    T = [],
    offs = [],
    raf = 0,
    alive = false,
    q = [],
    busy = false,
    curA = null,
    mode = 0;
  const $ = (s) => root.querySelector(s),
    at = (ms, fn) => T.push(setTimeout(fn, ms)),
    ph = (c) => root.classList.add(c);
  const sys = (t) => {
    const e = $(".ivsys");
    if (e) e.textContent = t;
  };

  /* ---------- Audio: efek suara disintesis Web Audio (tanpa file aset) ---------- */
  function ctx() {
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      ac = new A();
      const cp = ac.createDynamicsCompressor();
      mg = ac.createGain();
      sg = ac.createGain();
      sg.connect(mg);
      mg.connect(cp);
      cp.connect(ac.destination);
    }
    vol();
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function vol() {
    if (mg) mg.gain.value = P.mute ? 0 : P.vol;
    if (sg) sg.gain.value = P.sfx ? 0.55 : 0;
    if (curA) curA.volume = P.mute ? 0 : P.vol;
  }
  const env = (g, t, a, d, pk) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pk, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  };
  function osc(type, f1, f2, t, a, d, pk) {
    const o = ac.createOscillator(),
      g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    env(g, t, a, d, pk);
    o.connect(g);
    g.connect(sg);
    o.start(t);
    o.stop(t + a + d + 0.05);
  }
  function noise(t, d, f1, f2, pk, type) {
    const n = (ac.sampleRate * d) | 0,
      b = ac.createBuffer(1, n, ac.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < n; i++) x[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    s.buffer = b;
    f.type = type || "bandpass";
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(f2, t + d);
    env(g, t, d * 0.3, d * 0.7, pk);
    s.connect(f);
    f.connect(g);
    g.connect(sg);
    s.start(t);
  }
  const FX = {
    amb: (t) => {
      osc("sine", 55, 0, t, 2.5, 15, 0.22);
      osc("triangle", 110.4, 0, t, 3, 14, 0.08);
    },
    charge: (t) => {
      osc("sawtooth", 120, 1100, t, 2.6, 0.3, 0.05);
      noise(t, 2.8, 300, 4000, 0.05);
    },
    tick: (t, i) => {
      osc("sine", 500 + i * 130, 0, t, 0.005, 0.18, 0.25);
      noise(t, 0.08, 3000, 6000, 0.05);
    },
    impact: (t) => {
      osc("sine", 110, 28, t, 0.01, 1.2, 0.7);
      noise(t, 1.1, 2000, 100, 0.25, "lowpass");
    },
    scan: (t) => {
      noise(t, 1.4, 400, 3500, 0.12);
      osc("sine", 300, 1200, t, 0.1, 1.2, 0.05);
    },
    clunk: (t) => {
      osc("square", 140, 50, t, 0.005, 0.2, 0.15);
      osc("square", 200, 70, t + 0.35, 0.005, 0.18, 0.12);
      noise(t + 0.35, 0.12, 800, 300, 0.1);
    },
    chime: (t) => {
      osc("sine", 880, 0, t, 0.01, 1.2, 0.15);
      osc("sine", 1318, 0, t + 0.12, 0.01, 1.4, 0.12);
    },
  };
  const sfx = (n, i) => {
    if (alive && P.sfx && ctx())
      try {
        FX[n](ac.currentTime, i);
      } catch (e) {}
  };

  /* ---------- Suara AI: aset lokal assets/audio/voice/dN.mp3 bila ada, jika tidak -> SpeechSynthesis (suara bawaan browser) ---------- */
  function idleClose() {
    if (!alive && !busy && !q.length && ac) {
      ac.close().catch(() => {});
      ac = mg = sg = null;
    }
  }
  function speak(i, done) {
    const s = window.speechSynthesis;
    if (!s || !window.SpeechSynthesisUtterance) return done();
    const u = new SpeechSynthesisUtterance(LINES[i]),
      vs = s.getVoices();
    u.lang = "en-US";
    const v =
      vs.find(
        (v) =>
          /^en/i.test(v.lang) &&
          /female|zira|aria|jenny|samantha|susan|hazel|libby|sonia|google uk english female/i.test(
            v.name,
          ),
      ) || vs.find((v) => /^en/i.test(v.lang));
    if (v) u.voice = v;
    u.pitch = 1.12;
    u.rate = 0.92;
    u.volume = P.mute ? 0 : P.vol;
    u.onend = u.onerror = done;
    at(9000, done);
    s.speak(u);
  }
  function next() {
    if (busy || !q.length) return idleClose();
    busy = true;
    const i = q.shift();
    let fin = false;
    const done = () => {
      if (fin) return;
      fin = true;
      busy = false;
      curA = null;
      next();
    };
    const a = new Audio("assets/audio/voice/d" + (i + 1) + ".mp3");
    curA = a;
    a.volume = P.mute ? 0 : P.vol;
    a.onended = done;
    const fb = () => {
      if (fin || a.fb) return;
      a.fb = 1;
      curA = null;
      speak(i, done);
    };
    a.onerror = fb;
    a.play().catch(fb);
  }
  const say = (i) => {
    if (P.voice && !P.mute) {
      q.push(i);
      next();
    }
  };

  /* ---------- Partikel digital (canvas, rAF) ---------- */
  function particles() {
    if (raf) return;
    const c = $("canvas");
    if (rm || !c || !c.getContext) return;
    const x = c.getContext("2d");
    if (!x) return;
    let W, H;
    const rs = () => {
      W = c.width = innerWidth;
      H = c.height = innerHeight;
    };
    rs();
    addEventListener("resize", rs);
    offs.push(() => removeEventListener("resize", rs));
    const mx = Math.hypot(innerWidth, innerHeight) / 2,
      ps = Array.from({ length: innerWidth < 700 ? 45 : 90 }, () => ({
        a: Math.random() * 6.283,
        r: Math.random() * mx,
        s: 0.3 + Math.random() * 1.2,
        h: Math.random() < 0.5,
      }));
    const loop = () => {
      x.fillStyle = "rgba(5,8,22,.22)";
      x.fillRect(0, 0, W, H);
      for (const p of ps) {
        p.a += mode ? 0.012 : 0.002;
        p.r -= p.s * (mode === 0 ? 0.15 : mode === 1 ? 1.2 : 6);
        if (p.r < 6) {
          p.r = mx;
          p.a = Math.random() * 6.283;
        }
        x.globalAlpha = Math.min(1, p.r / 200);
        x.fillStyle = p.h ? "#00D9FF" : "#8B5CFF";
        x.fillRect(
          W / 2 + Math.cos(p.a) * p.r,
          H / 2 + Math.sin(p.a) * p.r * 0.7,
          2,
          2,
        );
      }
      x.globalAlpha = 1;
      raf = requestAnimationFrame(loop);
    };
    loop();
  }

  /* ---------- Timeline ---------- */
  const bootState = () =>
    new Promise((r) => {
      if (window.gtBoot) return r(window.gtBoot);
      addEventListener("gt:boot", () => r(window.gtBoot), { once: true });
      at(4000, () => r("timeout"));
    });
  function hud() {
    ph("p5");
    sys("INITIALIZING...");
    sfx("scan");
    sfx("impact");
    say(3);
    const li = [...root.querySelectorAll(".ivhud li")],
      bar = $(".ivbar b"),
      step = (n) => {
        li[n].classList.add("on");
        bar.style.width = (n + 1) * 20 + "%";
        sfx("tick", n + 2);
      };
    step(0);
    at(450, () => step(1));
    at(900, () => step(2));
    at(1350, async () => {
      // dua status terakhir hanya tampil setelah pengecekan perangkat ke server benar-benar selesai
      const st = await bootState();
      if (!alive) return;
      if (st === "ok") {
        step(3);
        at(450, () => step(4));
      } else {
        li[3].textContent = "[!!] SERVER NOT REACHED";
        li[3].classList.add("on", "er");
      }
    });
    at(2100, () => say(4));
    at(2800, () => say(5));
  }
  function run() {
    try {
      alive = true;
      root.classList.add("run");
      ctx();
      particles();
      sys("");
      try {
        speechSynthesis.getVoices();
      } catch (e) {}
      ph("p1");
      sys("SYSTEM AWAKENING...");
      sfx("amb");
      say(0);
      at(2400, () => {
        ph("p2");
        ph("pt");
        mode = 1;
        sys("OPENING VR PORTAL...");
        sfx("charge");
      });
      at(5200, () => {
        ph("p3");
        sys("");
        for (let i = 0; i < 6; i++)
          at(i * 400, () => {
            root.querySelectorAll(".ivl span")[i].classList.add("on");
            sfx("tick", i);
          });
      });
      at(7900, () => {
        ph("sw");
        sfx("impact");
        say(1);
      });
      at(8700, () => ph("tg"));
      at(9400, () => ph("pw"));
      at(10200, () => {
        ph("p4");
        sys("DEPLOYING VIRTUAL DEVICE...");
        sfx("clunk");
        at(900, () => sfx("scan"));
        say(2);
      });
      at(12400, hud);
      at(16400, () => {
        ph("p6");
        mode = 2;
        sys("");
        sfx("impact");
        at(500, () => sfx("chime"));
        at(2000, () => finish(false));
      });
    } catch (e) {
      finish(true);
    }
  }

  /* ---------- Selesai / skip: hentikan animasi, timer, audio ---------- */
  const key = (e) => {
    if (e.key === "Escape") finish(true);
    else if (
      e.key === "Enter" &&
      !root.classList.contains("run") &&
      !/INPUT|BUTTON/.test(document.activeElement.tagName)
    )
      run();
  };
  function finish(skip) {
    if (!root.classList.contains("built")) return;
    root.classList.remove("built");
    alive = false;
    T.forEach(clearTimeout);
    T = [];
    cancelAnimationFrame(raf);
    raf = 0;
    offs.forEach((f) => f());
    offs = [];
    removeEventListener("keydown", key);
    if (skip) {
      q = [];
      busy = false;
      try {
        speechSynthesis.cancel();
      } catch (e) {}
      if (curA) {
        curA.pause();
        curA = null;
      }
    }
    try {
      sessionStorage.setItem("gt_intro_seen", "1");
    } catch (e) {}
    if (sg && ac) sg.gain.setTargetAtTime(0, ac.currentTime, 0.15); // efek & ambient berhenti; dialog terakhir boleh selesai dulu
    const sc = document.querySelector(".scene");
    if (sc) sc.inert = false;
    root.classList.add("out");
    dispatchEvent(new Event("gt:introdone")); // os.js memastikan layar PIN/buat-PIN tampil setelah intro
    setTimeout(
      () => {
        document.documentElement.classList.remove("intro-on");
        root.className = "";
        root.innerHTML = "";
        idleClose();
      },
      skip ? 400 : 1000,
    );
  }

  /* ---------- Layar depan + kontrol audio ---------- */
  const ic = (d) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    d +
    "</svg>";
  const EM =
    '<svg class="em" viewBox="0 0 100 80"><defs><linearGradient id="ivg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f6ff"/><stop offset="1" stop-color="#3b8bff"/></linearGradient></defs><path d="M50 3L97 77H75L50 38 25 77H3z" fill="url(#ivg)"/><path d="M50 44L64 66H36z" fill="#9fe3ff"/></svg>';
  const SPK = '<path d="M4 9v6h4l5 4V5L8 9z"/>',
    GEAR =
      '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>';
  function build() {
    mode = 0;
    q = [];
    busy = false;
    root.className = "built";
    root.style.cssText = "";
    root.innerHTML =
      "<canvas></canvas>" +
      '<div class="ivfront"><div class="ivplanet"></div><div class="ivorb"></div><div class="ivbeam"></div><div class="ivped"></div><div class="ivht">' +
      EM +
      "</div>" +
      '<div class="ivbr">' +
      EM +
      "<div><b>INFIRO</b><small>— GAMETAB OS —</small></div></div>" +
      '<div class="ivlogo">' +
      EM +
      "<b>INFIRO</b><small>BEYOND THE DIGITAL REALITY</small></div>" +
      '<div class="ivpn ivsi"><h5>SYSTEM INFORMATION</h5>' +
      ic(
        '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M11 18h2"/>',
      ).replace("<svg", '<svg class="ic"') +
      '<p><span>Device</span>: INFIRO Tablet</p><p><span>OS</span>: GameTab OS</p><p><span>Status</span>: <i id="ivst">Checking…</i></p></div>' +
      '<div class="ivpn ivfh"><h5>FEATURE HIGHLIGHTS</h5>' +
      [
        [
          '<rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 11v4M6 13h4M16 12h.01M18 14h.01"/>',
          "Play Games",
          "Enjoy your favorite games",
        ],
        [
          '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>',
          "Camera",
          "Capture your moments",
        ],
        [
          '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
          "Gallery",
          "Save and view photos",
        ],
        [GEAR, "Settings", "Customize your device"],
      ]
        .map(
          (f) =>
            "<div>" +
            ic(f[0]) +
            "<span><b>" +
            f[1] +
            "</b><small>" +
            f[2] +
            "</small></span></div>",
        )
        .join("") +
      "</div>" +
      '<img class="ivchar" src="assets/img/infiro-ai.png" alt="" onerror="this.remove()">' +
      '<div class="ivpn ivai"><h5>INFIRO AI</h5><p>Welcome to INFIRO.<br><em>Ready to enter your digital universe?</em></p><div class="ivwav">' +
      Array.from(
        { length: 16 },
        (_, k) => '<i style="--k:' + k + '"></i>',
      ).join("") +
      "</div></div>" +
      '<button id="ivgo">' +
      ic('<path d="M7 4l13 8-13 8z" fill="currentColor"/>') +
      '<b>JALANKAN<small>TABLET VIRTUAL</small></b></button><div class="ivcap">— Klik untuk memulai pengalaman INFIRO —</div>' +
      '<div class="ivbd">INFIRO OS &nbsp;·&nbsp; Powered by GameTab OS</div><label class="ivlw"><input type="checkbox" id="ivlw"> Lewati Layar Ini</label></div>' +
      '<div class="ivst"><div class="ivportal"><i></i><i></i><i></i><i></i></div><div class="ivbrand"><div class="ivl" aria-label="INFIRO">' +
      [..."INFIRO"]
        .map((c, i) => '<span style="--i:' + i + '">' + c + "</span>")
        .join("") +
      '</div><p class="ivtag">Beyond the Digital Reality</p><p class="ivpw">Powered by GameTab OS</p></div>' +
      '<div class="ivtab"><u></u></div><div class="ivhud"><ul><li>[OK] INFIRO CORE ACTIVATED</li><li>[OK] VIRTUAL DEVICE DETECTED</li><li>[OK] SYSTEM INTERFACE LOADED</li><li>[OK] SECURITY MODULE READY</li><li>[OK] ENVIRONMENT INITIALIZED</li></ul><div class="ivbar"><b></b></div></div></div>' +
      '<div class="ivsys"></div><div class="ivfl"></div>' +
      '<div class="ivtop"><button id="ivm" aria-label="Mute"></button><button id="ivgr" aria-label="Pengaturan audio">' +
      ic(GEAR) +
      '</button><button id="ivi" aria-label="Info">' +
      ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>') +
      '</button><button id="ivmn" aria-label="Minimalkan panel">' +
      ic('<path d="M5 12h14"/>') +
      '</button><button id="ivsk" aria-label="Lewati intro">' +
      ic('<path d="M6 6l12 12M18 6L6 18"/>') +
      "</button>" +
      '<div class="ivset" id="ivset"><input id="ivv" type="range" min="0" max="100" aria-label="Volume"><button id="ivvo">AI VOICE</button><button id="ivfx">SFX</button></div></div>';
    const ui = () => {
      $("#ivm").innerHTML = ic(
        P.mute
          ? SPK + '<path d="M16 9l5 6M21 9l-5 6"/>'
          : SPK + '<path d="M16 8a5 5 0 010 8M18.5 5.5a9 9 0 010 13"/>',
      );
      $("#ivvo").setAttribute("aria-pressed", P.voice);
      $("#ivfx").setAttribute("aria-pressed", P.sfx);
      $("#ivv").value = P.vol * 100;
    };
    ui();
    const stt = () => {
      const e = $("#ivst"),
        v = window.gtBoot;
      if (!e) return;
      e.textContent =
        v === "ok"
          ? "Ready to Launch ●"
          : v === "fail"
            ? "Server not reached"
            : "Checking…";
      e.className = v === "ok" ? "ok" : v === "fail" ? "er" : "";
    };
    stt();
    addEventListener("gt:boot", stt);
    offs.push(() => removeEventListener("gt:boot", stt)); // status sungguhan dari pengecekan perangkat ke server
    $("#ivm").onclick = () => {
      P.mute = !P.mute;
      save();
      vol();
      ui();
      if (P.mute)
        try {
          speechSynthesis.cancel();
        } catch (e) {}
    };
    $("#ivgr").onclick = () => $("#ivset").classList.toggle("on");
    $("#ivi").onclick = () => {
      sys("ENTER = MULAI  ·  ESC = LEWATI");
      at(3500, () => alive || sys(""));
    };
    $("#ivmn").onclick = () => root.classList.toggle("min");
    $("#ivv").oninput = (e) => {
      P.vol = e.target.value / 100;
      vol();
    };
    $("#ivv").onchange = save;
    $("#ivvo").onclick = () => {
      P.voice = !P.voice;
      save();
      ui();
      if (!P.voice) {
        q = [];
        try {
          speechSynthesis.cancel();
        } catch (e) {}
        if (curA) curA.pause();
      }
    };
    $("#ivfx").onclick = () => {
      P.sfx = !P.sfx;
      save();
      vol();
      ui();
    };
    $("#ivlw").checked = localStorage.gt_intro_on === "0";
    $("#ivlw").onchange = (e) => {
      try {
        localStorage.gt_intro_on = e.target.checked ? "0" : "1";
      } catch (x) {}
    };
    $("#ivsk").onclick = () => finish(true);
    $("#ivgo").onclick = run;
    root.onpointermove = (e) => {
      if (rm || e.pointerType !== "mouse") return;
      root.style.setProperty("--mx", (e.clientX / innerWidth - 0.5).toFixed(3));
      root.style.setProperty(
        "--my",
        (e.clientY / innerHeight - 0.5).toFixed(3),
      );
    };
    addEventListener("keydown", key);
    particles();
    const sc = document.querySelector(".scene");
    if (sc) sc.inert = true; // tombol/PIN di bawah overlay tidak bisa difokus selama intro
  }
  window.GTIntro = {
    play() {
      if (root.classList.contains("run")) return;
      document.documentElement.classList.add("intro-on");
      build();
      run();
    },
  };
  if (document.documentElement.classList.contains("intro-on")) build();
})();
