/* INFIRO — System Awakening. 3D WebGL dengan Three.js lokal. Hanya overlay visual: PIN/login tetap di os.js. */
(() => {
  "use strict";
  const root = document.getElementById("intro");
  if (!root) return;
  const rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let P = { mute: false };
  try {
    Object.assign(
      P,
      JSON.parse(localStorage.getItem("gt_intro_prefs") || "{}"),
    );
  } catch (e) {}
  let gated = false,
    cv,
    hud,
    sub,
    ac,
    raf = 0,
    t = 0,
    last = 0,
    W,
    H,
    u,
    dpr,
    N,
    slow = 0,
    ci = 0,
    fi = 0,
    job = null,
    parts = [],
    live = false,
    endT = 0;
  const TAU = 6.283,
    cl = (v) => Math.max(0, Math.min(1, v)),
    ph = (a, b) => cl((t - a) / (b - a)),
    lerp = (a, b, k) => a + (b - a) * k,
    ease = (k) => k * k * (3 - 2 * k),
    rnd = (a, b) => a + Math.random() * (b - a);

  /* audio sintetis */
  function beep(f, f2, d, type = "sine", vol = 0.08) {
    if (P.mute || !ac || ac.state !== "running") return;
    const o = ac.createOscillator(),
      a = ac.createGain(),
      n = ac.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f, n);
    o.frequency.exponentialRampToValueAtTime(f2, n + d);
    a.gain.setValueAtTime(vol, n);
    a.gain.exponentialRampToValueAtTime(0.001, n + d);
    o.connect(a);
    a.connect(ac.destination);
    o.start();
    o.stop(n + d);
  }
  function unlock() {
    if (P.mute) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    ac = ac || new A();
    ac.resume();
  }

  /* efek suara berbasis noise: tebasan, ledakan, raungan */
  function noise(d, f1, f2, vol = 0.2) {
    if (P.mute || !ac || ac.state !== "running") return;
    const n = ac.currentTime,
      b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate),
      x = b.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      a = ac.createGain();
    src.buffer = b;
    f.type = "bandpass";
    f.frequency.setValueAtTime(f1, n);
    f.frequency.exponentialRampToValueAtTime(f2, n + d);
    a.gain.setValueAtTime(0.001, n);
    a.gain.exponentialRampToValueAtTime(vol, n + d * 0.15);
    a.gain.exponentialRampToValueAtTime(0.001, n + d);
    src.connect(f);
    f.connect(a);
    a.connect(ac.destination);
    src.start();
  }
  const slash = () => {
    noise(0.35, 600, 5000, 0.35);
    beep(1500, 300, 0.25, "triangle");
  };
  const boom = () => {
    noise(1.6, 900, 40, 0.6);
    beep(120, 30, 1.2, "sine", 0.3);
  };
  const roar = () => dragonVoice(1.6, 140, 70, 0.25);
  const deathCry = () => {
    dragonVoice(1.3, 420, 190, 0.3);
    setTimeout(() => {
      if (live) dragonVoice(2.2, 230, 38, 0.28);
    }, 1100);
  };
  /* suara naga: gergaji bergetar (growl) + napas noise; f1→f2 = tinggi nada */
  function dragonVoice(d, f1, f2, vol) {
    if (P.mute || !ac || ac.state !== "running") return;
    const n = ac.currentTime,
      a = ac.createGain(),
      lp = ac.createBiquadFilter(),
      lfo = ac.createOscillator(),
      depth = ac.createGain();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    a.gain.setValueAtTime(0.001, n);
    a.gain.exponentialRampToValueAtTime(vol, n + 0.15);
    a.gain.setValueAtTime(vol, n + d * 0.6);
    a.gain.exponentialRampToValueAtTime(0.001, n + d);
    lfo.frequency.value = 27;
    depth.gain.value = f1 * 0.18;
    lfo.connect(depth);
    for (const m of [1, 1.51, 0.5]) {
      const o = ac.createOscillator();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(f1 * m, n);
      o.frequency.exponentialRampToValueAtTime(f2 * m, n + d);
      depth.connect(o.frequency);
      o.connect(lp);
      o.start(n);
      o.stop(n + d);
    }
    lp.connect(a);
    a.connect(ac.destination);
    lfo.start(n);
    lfo.stop(n + d);
    noise(d, f1 * 6, f2 * 3, vol);
  }
  const whoosh = () => noise(0.6, 2500, 300, 0.25);
  const FX = [
    [0.1, () => beep(50, 110, 4, "sine", 0.12)],
    [4.8, () => noise(0.8, 4000, 200, 0.3)],
    [6.6, roar],
    [9.2, roar],
    [9.6, whoosh],
    [14.8, slash],
    [16.2, roar],
    [16.5, whoosh],
    [19.1, slash],
    [19.2, boom],
    [21, roar],
    [22.6, whoosh],
    [23.6, slash],
    [23.8, boom],
    [24.5, deathCry],
    [32.8, () => noise(2.5, 200, 3000, 0.25)],
    [36.6, whoosh],
  ];

  /* narator: suara bawaan perangkat (SpeechSynthesis) */
  const tts = window.speechSynthesis;
  const hush = () => {
    if (tts) tts.cancel();
  };
  function narrate(s) {
    if (P.mute || !tts || !window.SpeechSynthesisUtterance) return;
    hush();
    const m = new SpeechSynthesisUtterance(s);
    m.lang = "en-US";
    m.rate = 1.1;
    m.pitch = 0.95;
    const v = tts.getVoices().find((v) => /^en/i.test(v.lang));
    if (v) m.voice = v;
    tts.speak(m);
  }
  const VO = {
    "INFIRO SYSTEM": "Infiro system initializing. Running system checks.",
    "UNKNOWN THREAT DETECTED":
      "Warning! Unknown threat detected. Bug Dragon. Threat level critical.",
    "ACTION: DODGE": "Movement verified.",
    "COMBAT MODE ACTIVATED": "Combat mode activated. Energy sword ready.",
    "ACTION: ATTACK": "Attack. Action valid.",
    "ACTION: DEFENSE": "Defense. Damage prevented.",
    "ACTION: ENERGY STRIKE": "Energy strike. Power stable.",
    "FINAL ATTACK PREPARATION":
      "Final attack authorized. Power one hundred percent.",
    "BUG DRAGON: DEFEATED": "Bug Dragon defeated. All systems secured.",
    "FINAL SYSTEM DIAGNOSTIC": "Final diagnostic. Verification complete.",
  };

  /* HUD: SCANNING → ANALYZING → VERIFYING → SUCCESS */
  function panel(title, lines, dur, red) {
    hud.className = "ahud" + (red ? " red" : "");
    hud.innerHTML = "<b>" + title + "</b><em></em><div></div><i><s></s></i>";
    job = { t0: t, lines, dur, n: 0, red };
    if (title === "BUG DRAGON: DEFEATED")
      setTimeout(() => {
        if (live) narrate(VO[title]);
      }, 2800);
    else narrate(VO[title]);
    beep(red ? 220 : 660, red ? 110 : 990, 0.3, red ? "sawtooth" : "sine");
  }
  function tickHud() {
    if (!job) return;
    const k = cl((t - job.t0) / job.dur),
      want = Math.floor(cl(k / 0.85) * job.lines.length);
    while (job.n < want) {
      const p = document.createElement("p");
      p.textContent = job.lines[job.n++];
      hud.children[2].appendChild(p);
      beep(900 + job.n * 90, 900, 0.07);
    }
    hud.children[1].textContent = job.red
      ? "!!! WARNING !!!"
      : k < 0.25
        ? "SCANNING..."
        : k < 0.5
          ? "ANALYZING..."
          : k < 0.85
            ? "VERIFYING..."
            : "SUCCESS!";
    hud.querySelector("s").style.transform = "scaleX(" + k + ")";
  }
  const ok = (a) => a.map((x) => "[OK] " + x);
  const net = () => (navigator.onLine ? "ONLINE" : "OFFLINE");
  const srv = () =>
    window.gtBoot === "ok"
      ? "VERIFIED"
      : window.gtBoot === "fail"
        ? "NOT REACHED"
        : "CHECKING";
  const say = (s) => (sub.textContent = s);
  const CUES = [
    [
      0,
      () => {
        say("SYSTEM INITIALIZATION");
        panel(
          "INFIRO SYSTEM",
          [
            ...ok(["CORE SYSTEM"]),
            "NETWORK: " + net(),
            ...ok(["SECURITY", "INTERFACE"]),
            "DATABASE: " + srv(),
            ...ok(["MODULES"]),
          ],
          4.2,
        );
      },
    ],
    [
      5,
      () => {
        say("BUG DRAGON");
        panel(
          "UNKNOWN THREAT DETECTED",
          [
            "ENTITY: BUG DRAGON",
            "THREAT LEVEL: CRITICAL",
            "SYSTEM SECURITY: COMPROMISED",
          ],
          2.5,
          true,
        );
        beep(90, 40, 1.8, "sawtooth", 0.15);
      },
    ],
    [
      9.4,
      () => {
        say("COMBAT ACTIVATION");
        panel("ACTION: DODGE", ok(["MOVEMENT VERIFIED"]), 1.6);
      },
    ],
    [
      11.6,
      () => {
        panel(
          "COMBAT MODE ACTIVATED",
          ["WEAPON: DIGITAL ENERGY SWORD", "STATUS: READY"],
          2,
        );
        beep(200, 1400, 0.9, "triangle", 0.12);
      },
    ],
    [
      14,
      () => {
        say("REAL-TIME VERIFICATION");
        panel(
          "ACTION: ATTACK",
          ok([
            "USER AUTHENTICATED",
            "ACTION VALID",
            "SYSTEM RESPONSE",
            "SECURITY VERIFIED",
          ]),
          2,
        );
      },
    ],
    [
      16.3,
      () =>
        panel(
          "ACTION: DEFENSE",
          ok(["MOVEMENT VALID", "COLLISION CHECKED", "DAMAGE PREVENTED"]),
          1.8,
        ),
    ],
    [
      18.4,
      () =>
        panel(
          "ACTION: ENERGY STRIKE",
          ok(["ENERGY SOURCE", "POWER STABLE", "EXECUTION VALID"]),
          1.6,
        ),
    ],
    [
      20.3,
      () => {
        say("FINAL STRIKE");
        panel(
          "FINAL ATTACK PREPARATION",
          [
            ...ok(["CORE ENERGY", "SYSTEM STABILITY", "ATTACK AUTHORIZATION"]),
            "POWER: 100%",
            "FINAL STRIKE: READY",
          ],
          2.4,
        );
        beep(80, 900, 2.6, "sawtooth", 0.07);
      },
    ],
    [
      23.8,
      () => {
        beep(160, 30, 1.4, "square", 0.2);
        burst(2.5, 3.5, N);
      },
    ],
    [
      25.2,
      () => {
        say("BUG DEFEATED");
        panel(
          "BUG DRAGON: DEFEATED",
          [
            "THREAT LEVEL: 0",
            ...ok([
              "MALWARE CHECK",
              "BUG DETECTION",
              "SECURITY SCAN",
              "DATABASE INTEGRITY",
              "SYSTEM STABILITY",
            ]),
            "ALL SYSTEMS SECURED",
          ],
          3.6,
        );
      },
    ],
    [
      29.2,
      () => {
        say("SYSTEM SECURED");
        panel(
          "FINAL SYSTEM DIAGNOSTIC",
          [
            "NETWORK ........ " + net(),
            "SECURITY ....... SECURE",
            "DATABASE ....... " + srv(),
            "INTERFACE ...... READY",
            "PERFORMANCE .... OPTIMAL",
            "BUG STATUS ..... NONE",
            "VERIFICATION COMPLETE",
          ],
          3,
        );
      },
    ],
    [
      32.6,
      () => {
        say("WELCOME TO INFIRO");
        narrate("Portal open. Welcome to Infiro.");
        hud.classList.add("off");
        job = null;
        beep(150, 1200, 3, "triangle", 0.1);
      },
    ],
    [36.4, () => warp()],
  ];

  /* dunia 3D (Three.js lokal) */
  let waves, fire, R, S, C, H3, D3, portal, sparks, amb, T3;
  const mat = (c, e = 0) =>
    new T3.MeshStandardMaterial({
      color: c,
      emissive: e,
      roughness: 0.55,
      metalness: 0.25,
      flatShading: true,
    });
  function add(par, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const o = new T3.Mesh(geo, m);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    par.add(o);
    return o;
  }
  const bx = (a, b, c) => new T3.BoxGeometry(a, b, c),
    cone = (r, h, n = 4) => new T3.ConeGeometry(r, h, n);
  const grp = (par, x, y, z) => {
    const o = new T3.Group();
    o.position.set(x, y, z);
    par.add(o);
    return o;
  };
  function label(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"));
    return new T3.MeshBasicMaterial({
      map: new T3.CanvasTexture(c),
      transparent: true,
    });
  }
  const word = (str, col, size) =>
    label(512, 192, (x) => {
      x.fillStyle = col;
      x.textAlign = "center";
      x.font = "900 " + size + "px system-ui";
      x.fillText(str, 256, 120);
    });
  function makeHero() {
    const h = grp(S, -4, 0, 0),
      body = grp(h, 0, 0, 0),
      skin = mat(0xe9ad80),
      black = mat(0x14171f),
      blue = mat(0x1456e0, 0x03154a),
      white = mat(0xeeeeee),
      hair = mat(0x100e13);
    h.legs = [-0.36, 0.36].map((x) => {
      const l = grp(body, x, 1.4, 0);
      add(l, bx(0.6, 1.1, 0.65), black, 0, -0.55);
      add(l, bx(0.68, 0.28, 0.95), blue, 0, -1.19, 0.12);
      add(l, bx(0.7, 0.1, 0.97), white, 0, -1.36, 0.12);
      add(l, bx(0.05, 0.7, 0.2), blue, x * 0.9, -0.6);
      for (const y of [-0.45, -0.8]) add(l, bx(0.66, 0.09, 0.71), blue, 0, y);
      add(l, bx(0.2, 0.34, 0.4), black, x * 0.95, -0.55);
      return l;
    });
    add(body, bx(1.5, 1.45, 0.8), black, 0, 2.12);
    add(body, bx(1.2, 0.35, 0.35), black, 0, 2.8, -0.45);
    const shirt = label(512, 192, (x) => {
      x.textAlign = "center";
      x.fillStyle = "#fff";
      x.font = "italic 900 108px system-ui";
      x.fillText("INFIRO", 256, 105);
      x.fillStyle = "#2f9bff";
      x.font = "700 46px system-ui";
      x.fillText("Tablet Virtual", 256, 165);
    });
    add(body, new T3.PlaneGeometry(1.4, 0.53), shirt, 0, 2.3, 0.41);
    add(
      body,
      new T3.PlaneGeometry(1.3, 0.5),
      word("INFIRO", "#fff", 115),
      0,
      2.3,
      -0.41,
      0,
      Math.PI,
    );
    for (const x of [-0.62, 0.62]) add(body, bx(0.14, 1.1, 0.86), blue, x, 2.3);
    for (const x of [-0.14, 0.14])
      add(body, bx(0.04, 0.4, 0.04), blue, x, 2.62, 0.43);
    add(body, bx(0.95, 0.38, 0.08), black, 0, 1.68, 0.41);
    add(
      body,
      new T3.TorusGeometry(0.3, 0.035, 4, 16, 3.14),
      white,
      0.48,
      1.42,
      0.42,
      0,
      0,
      3.14,
    );
    add(body, bx(1.05, 1, 0.95), skin, 0, 3.38);
    const mood = (kind) =>
      label(128, 128, (x) => {
        x.fillStyle = x.strokeStyle = "#17100e";
        const war = kind > 0;
        for (const [e, n] of [
          [38, 1],
          [90, -1],
        ]) {
          x.beginPath();
          x.ellipse(e, 58, 8, war ? 8 : 12, 0, 0, 7);
          x.fill();
          x.lineWidth = 9;
          x.beginPath();
          x.moveTo(e - 17 * n, war ? 30 : 38);
          x.lineTo(e + 17 * n, war ? 48 : 36);
          x.stroke();
        }
        if (kind === 2) {
          x.fillStyle = "#4a100c";
          x.beginPath();
          x.ellipse(64, 93, 21, 19, 0, 0, 7);
          x.fill();
          x.fillStyle = "#fff";
          x.fillRect(49, 77, 30, 8);
        } else if (kind === 1) {
          x.fillStyle = "#fff";
          x.fillRect(43, 82, 42, 17);
          x.lineWidth = 4;
          x.strokeRect(43, 82, 42, 17);
          x.beginPath();
          x.moveTo(43, 90);
          x.lineTo(85, 90);
          x.stroke();
        } else {
          x.lineWidth = 6;
          x.beginPath();
          x.moveTo(50, 91);
          x.lineTo(78, 89);
          x.stroke();
        }
      });
    h.moods = [mood(0), mood(1), mood(2)];
    h.face = add(
      body,
      new T3.PlaneGeometry(1, 0.95),
      h.moods[0],
      0,
      3.36,
      0.48,
    );
    add(body, bx(1.15, 0.35, 1.05), hair, 0, 3.95);
    add(body, bx(1.15, 0.8, 0.2), hair, 0, 3.6, -0.53);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      add(
        body,
        cone(0.22, 0.7),
        hair,
        Math.sin(a) * 0.42,
        4.15 + (i % 3) * 0.09,
        Math.cos(a) * 0.4 - 0.05,
        Math.cos(a) * 0.7,
        0,
        -Math.sin(a) * 0.7,
      );
    }
    h.arms = [-0.98, 0.98].map((x) => {
      const a = grp(body, x, 2.75, 0);
      add(a, bx(0.42, 1.05, 0.5), black, 0, -0.5);
      add(a, bx(0.44, 0.1, 0.52), blue, 0, -0.95);
      add(a, bx(0.36, 0.3, 0.4), skin, 0, -1.18);
      return a;
    });
    const sw = (h.sword = grp(h.arms[1], 0, -1.2, 0));
    sw.rotation.x = 1.57;
    const glow = new T3.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.35,
      blending: T3.AdditiveBlending,
      depthWrite: false,
    });
    add(
      sw,
      bx(0.09, 2.4, 0.2),
      new T3.MeshBasicMaterial({ color: 0xdffcff }),
      0,
      1.4,
    );
    add(sw, bx(0.26, 2.55, 0.42), glow, 0, 1.42);
    add(sw, bx(0.18, 0.14, 0.75), blue, 0, 0.2);
    h.body = body;
    return h;
  }
  function makeDragon() {
    const d = grp(S, 5, 0, 0),
      sc = mat(0x211c30, 0x0c0520),
      plate = mat(0x39304f),
      mem = new T3.MeshStandardMaterial({
        color: 0x2b1248,
        emissive: 0x250a4a,
        side: T3.DoubleSide,
      }),
      vio = mat(0x853bff, 0x5a1fd0),
      bone = mat(0xd8cfe8),
      red = new T3.MeshBasicMaterial({ color: 0xff2457 });
    const ball = (par, r, x, y, z, m = sc) =>
      add(par, new T3.IcosahedronGeometry(r, 1), m, x, y, z);
    ball(d, 1.6, 0, 2.6, -0.4).scale.set(1, 1, 1.35);
    add(d, cone(1.1, 1.8, 5), plate, 0, 2.6, 0.9, 1.9);
    for (const x of [-1.2, 1.2])
      for (const z of [-1.3, 0.8]) {
        add(d, bx(0.65, 1.7, 0.8), sc, x, 1.45, z, 0.25);
        add(d, bx(0.55, 1, 0.6), plate, x * 1.05, 0.55, z + 0.1, -0.2);
        for (let i = -1; i < 2; i++)
          add(d, cone(0.13, 0.55), bone, x + i * 0.24, 0.15, z + 0.65, 1.57);
      }
    for (let i = 0; i < 11; i++) {
      const k = i / 10;
      ball(d, 1 - k * 0.82, Math.sin(k * 4) * 1.3, 2.3 - k * 1.8, -1.7 - k * 4);
      add(
        d,
        cone(0.22 - k * 0.15, 0.8 - k * 0.4),
        vio,
        Math.sin(k * 4) * 1.3,
        3.25 - k * 2.5,
        -1.7 - k * 4,
        -0.5,
      );
    }
    for (let i = 0; i < 7; i++) {
      const k = i / 6,
        y = 3.2 + k * 2.5,
        z = 0.7 + Math.sin(k * 2.6) * 1.1;
      ball(d, 0.85 - k * 0.3, 0, y, z);
      add(d, cone(0.2, 0.8), vio, 0, y + 0.65, z - 0.45, -0.8);
    }
    const hd = (d.head = grp(d, 0, 5.9, 1.6));
    add(hd, bx(1.3, 0.95, 1.3), sc);
    add(hd, bx(0.85, 0.42, 1.35), plate, 0, 0.08, 1.15);
    d.jaw = grp(hd, 0, -0.35, 0.35);
    add(d.jaw, bx(0.75, 0.24, 1.6), sc, 0, -0.1, 0.75);
    for (const x of [-0.3, 0.3]) {
      for (let i = 0; i < 4; i++) {
        add(hd, cone(0.07, 0.28), bone, x, -0.25, 0.9 + i * 0.27, 3.14);
        add(d.jaw, cone(0.06, 0.24), bone, x, 0.12, 0.6 + i * 0.27);
      }
      add(hd, bx(0.1, 0.14, 0.34), red, x * 2.2, 0.18, 0.45);
      add(hd, cone(0.2, 1.7, 6), bone, x * 1.7, 0.8, -0.7, -1);
      add(hd, cone(0.14, 1, 5), plate, x * 2.5, 0.15, -0.65, -1.4, 0, -x);
    }
    add(
      hd,
      new T3.PlaneGeometry(1.5, 0.56),
      word("BUG", "#ff5ce1", 150),
      0,
      0.66,
      0.68,
    );
    d.wings = [-1, 1].map((n) => {
      const w = grp(d, n * 0.9, 3.7, -0.6),
        sh = new T3.Shape();
      [
        [0, 0],
        [2, 3],
        [5.6, 2.6],
        [4.3, 1.4],
        [4.6, 0.1],
        [3.1, 0.5],
        [2.8, -1],
        [1.5, -0.1],
        [0, -1],
      ].forEach((q, i) => (i ? sh.lineTo(q[0] * n, q[1]) : sh.moveTo(0, 0)));
      add(w, new T3.ShapeGeometry(sh), mem);
      for (const [x, y] of [
        [2, 3],
        [5.6, 2.6],
        [4.6, 0.1],
        [2.8, -1],
      ])
        add(
          w,
          bx(Math.hypot(x, y), 0.13, 0.13),
          plate,
          (x * n) / 2,
          y / 2,
          0,
          0,
          0,
          Math.atan2(y, x * n),
        );
      w.n = n;
      return w;
    });
    d.rotation.y = -1.25;
    return d;
  }
  function scene() {
    T3 = window.THREE;
    R = new T3.WebGLRenderer({
      canvas: cv,
      antialias: dpr > 1,
      powerPreference: "high-performance",
    });
    S = new T3.Scene();
    S.background = new T3.Color(0x050816);
    S.fog = new T3.Fog(0x050816, 20, 60);
    C = new T3.PerspectiveCamera(45, 1, 0.1, 120);
    amb = new T3.HemisphereLight(0x9fc4ff, 0x1a0830, 0.95);
    S.add(amb);
    for (const [c, x, z, i] of [
      [0xffffff, -2, 9, 0.7],
      [0x00e5ff, -10, -4, 1.1],
      [0x853bff, 10, -3, 1.4],
    ]) {
      const l = new T3.DirectionalLight(c, i);
      l.position.set(x, 7, z);
      S.add(l);
    }
    S.add(new T3.GridHelper(80, 40, 0x1677ff, 0x10306e));
    for (const r of [1.5, 2.1])
      add(
        S,
        new T3.TorusGeometry(r, 0.035, 4, 48),
        new T3.MeshBasicMaterial({ color: 0x00e5ff }),
        -4,
        0.03,
        0,
        1.57,
      );
    for (let i = 0; i < 26; i++) {
      const x = (i - 13) * 2.6,
        y = 2 + ((i * 7) % 9);
      add(
        S,
        bx(1.3, y, 1),
        mat(0x0a1438, 0x03081c),
        x,
        y / 2,
        -18 - (i % 4) * 2,
      );
      add(
        S,
        bx(0.1, y, 0.1),
        new T3.MeshBasicMaterial({ color: i % 3 ? 0x1677ff : 0x853bff }),
        x + 0.66,
        y / 2,
        -17.4 - (i % 4) * 2,
      );
    }
    const pts = new Float32Array(N * 12);
    for (let i = 0; i < pts.length; i += 3)
      pts.set([rnd(-20, 20), rnd(0, 12), rnd(-15, 8)], i);
    const bg = new T3.BufferGeometry();
    bg.setAttribute("position", new T3.BufferAttribute(pts, 3));
    sparks = new T3.Points(
      bg,
      new T3.PointsMaterial({ color: 0x00e5ff, size: 0.08 }),
    );
    S.add(sparks);
    H3 = makeHero();
    D3 = makeDragon();
    portal = grp(S, -4, 3, -7);
    [0x00e5ff, 0x1677ff, 0x853bff].forEach((c, i) =>
      add(
        portal,
        new T3.TorusGeometry(2.6 + i * 0.35, 0.09, 6, 64, 5.4),
        new T3.MeshBasicMaterial({ color: c }),
      ),
    );
    add(
      portal,
      new T3.CircleGeometry(2.5, 48),
      new T3.MeshBasicMaterial({
        color: 0x0b3fa8,
        transparent: true,
        opacity: 0.7,
      }),
    );
    add(
      portal,
      new T3.PlaneGeometry(4, 1.5),
      word("INFIRO", "#fff", 115),
      0,
      0,
      0.05,
    );
    const fx = (geo, c) =>
      add(
        S,
        geo,
        new T3.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.85,
          blending: T3.AdditiveBlending,
          depthWrite: false,
          side: T3.DoubleSide,
        }),
      );
    waves = [14.8, 19.1, 23.3].map((at, i) => {
      const w = fx(new T3.RingGeometry(1.1, 1.7, 32, 1, -1.2, 2.4), 0x00e5ff);
      w.at = at;
      w.big = 1 + i * 0.45;
      w.rotation.z = [-0.7, 0.7, 0][i];
      return w;
    });
    fire = Array.from({ length: 14 }, (_, i) =>
      fx(new T3.IcosahedronGeometry(0.45, 0), i % 2 ? 0x853bff : 0xff2457),
    );
    parts = [];
    size();
  }
  function burst(x, y, n) {
    const g0 = new T3.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < n; i++) {
      const o = add(
        S,
        g0,
        new T3.MeshBasicMaterial({ color: i % 2 ? 0x00e5ff : 0x853bff }),
        x,
        y,
        0,
      );
      parts.push({
        o,
        v: [rnd(-6, 6), rnd(-3, 7), rnd(-5, 5)],
        l: rnd(0.6, 1.8),
      });
    }
  }
  /* sudut kamera: [waktu, posisi awal, posisi akhir, titik fokus] — tiap baris = satu potongan shot */
  const SHOTS = [
    [0, [-9, 5, -8], [-7.5, 4, -5], [-3, 2.5, 0]],
    [4.8, [-1, 4, 15], [0, 4.5, 14], [1, 3.5, 0]],
    [6.6, [-1.5, 4.5, 3.5], [0.2, 5.6, 2.6], [3.6, 5.6, 0]],
    [8.4, [-1.3, 3.5, 1], [-1.8, 3.4, 0.6], [-4, 3.3, 0]],
    [9.2, [-2, 3, 12], [-3, 3, 11], [-0.5, 3, 0]],
    [11.6, [-2.4, 1.8, 2.6], [-2.2, 2.4, 3.2], [-3.3, 1.8, 0.8]],
    [13, [-0.2, 1.1, 2.4], [-0.8, 2, 4], [-4, 2.8, 0]],
    [14, [-3, 3.5, 10], [-1, 3, 9], [-0.5, 2.8, 0]],
    [14.75, [-6.5, 4, 4.5], [0, 4.5, 6], [1.5, 3.5, 0]],
    [16.3, [-8, 4.6, 2.5], [-7.5, 4.3, 3.2], [2, 3.5, 0]],
    [18.4, [1, 2.5, 7], [0, 2, 8], [0, 3, 0]],
    [19.05, [-7, 3.2, 2.5], [-0.5, 4.5, 5], [2, 3.8, 0]],
    [20.3, [-1, 2, 4], [-5, 2.5, 5], [-4, 2.5, 0]],
    [22.6, [0, 3, 14], [1, 5, 12], [0.5, 4, 0]],
    [25.2, [-2, 5, 14], [0, 4, 13], [2, 3, 0]],
    [27, [-0.5, 1.6, 4.5], [-2, 2.8, 5.5], [-4, 2.7, 0]],
    [32.6, [-4, 4.5, 9], [-4, 3.6, 3], [-4, 2.8, -6]],
  ];
  function draw(dt, time) {
    let i = SHOTS.length - 1;
    while (i && SHOTS[i][0] > t) i--;
    const [a, p0, p1, f] = SHOTS[i],
      k = ease(cl((t - a) / ((SHOTS[i + 1] ? SHOTS[i + 1][0] : 37) - a)));
    const far = Math.max(1, Math.pow(1.1 / C.aspect, 0.55)),
      sh = rm ? 0 : t > 6.8 && t < 8 ? 0.07 : t > 23.8 && t < 24.6 ? 0.3 : 0,
      orbit = gated ? Math.sin(time / 2500) * 2 : 0;
    C.position.set(
      f[0] + (lerp(p0[0], p1[0], k) - f[0]) * far + rnd(-sh, sh) + orbit,
      f[1] + (lerp(p0[1], p1[1], k) - f[1]) * far + rnd(-sh, sh),
      f[2] + (lerp(p0[2], p1[2], k) - f[2]) * far,
    );
    C.lookAt(f[0], f[1], f[2]);
    const dodge =
        Math.sin(ph(9.6, 11.2) * Math.PI) + Math.sin(ph(16.4, 17.8) * Math.PI),
      hit =
        Math.sin(ph(14.4, 15.4) * Math.PI) + Math.sin(ph(18.7, 19.8) * Math.PI),
      leap = ph(22.6, 24.4),
      go = ph(33, 36.5),
      sword = ph(11.8, 13),
      win = t > 26 && t < 32.6;
    H3.position.set(
      -4 + hit * 2.2 + Math.sin(leap * Math.PI) * 6,
      Math.sin(leap * Math.PI) * 4.5 + dodge * 1.4,
      dodge * 1.6 - go * 6.5,
    );
    H3.rotation.y =
      t < 27 ? 1.5 : t < 32.6 ? lerp(1.5, 0.2, ph(27, 28)) : Math.PI;
    /* salto belakang lalu guling samping: jongkok, putar di pinggang, mendarat */
    const flip = -6.283 * ease(ph(9.7, 11)),
      roll = 6.283 * ease(ph(16.5, 17.7)),
      crouch = [9.45, 11, 16.25, 17.7].reduce(
        (n, a) => n + Math.sin(ph(a, a + 0.35) * Math.PI),
        0,
      );
    H3.body.rotation.set(flip + hit * 0.35 + crouch * 0.25, 0, roll);
    H3.body.position.set(
      2 * Math.sin(roll),
      2 - 2 * Math.cos(flip || roll) - crouch * 0.35,
      -2 * Math.sin(flip),
    );
    H3.face.material =
      H3.moods[
        (t > 14.3 && t < 15.6) || (t > 18.6 && t < 20) || (t > 22.6 && t < 24.6)
          ? 2
          : t > 6.6 && t < 26
            ? 1
            : 0
      ];
    for (const w of waves) {
      const k = ph(w.at, w.at + 0.6);
      w.visible = k > 0 && k < 1;
      w.position.set(lerp(-2.6, 3.2, k), lerp(2.6, 4, k), 0);
      w.scale.setScalar(w.big * (0.6 + k));
      if (t >= w.at + 0.6 && t - dt < w.at + 0.6) burst(3.2, 4, N >> 1);
    }
    fire.forEach((o, i) => {
      const s0 = t < 14 ? 9.3 : t < 19 ? 16.2 : 21,
        k = (t - s0 - i * 0.06) / 0.7;
      o.visible = k > 0 && k < 1;
      o.position.set(
        lerp(2.2, -6, k),
        lerp(5.4, 1.6, k) + Math.sin(i * 7) * 0.4,
        Math.cos(i * 5) * 0.4,
      );
      o.scale.setScalar(0.5 + k * 1.4);
    });
    H3.arms[1].rotation.x = win
      ? -2.9 * ph(27, 28)
      : sword * -1 +
        hit * -1.3 -
        (t > 20.3 && t < 24 ? 1.7 - ph(23.5, 24) * 2.2 : 0);
    H3.arms[0].rotation.x = Math.sin(ph(11.6, 12.4) * Math.PI) * -1.4;
    const step = go > 0 && go < 1 ? Math.sin(t * 8) * 0.6 : 0;
    const tuck = Math.min(1.4, dodge * 1.5 + crouch * 0.6);
    H3.legs[0].rotation.x = step - hit * 0.5 - tuck;
    H3.legs[1].rotation.x = -step + hit * 0.5 - tuck * 0.7;
    H3.arms[0].rotation.x -= tuck;
    H3.arms[0].rotation.z = -dodge * 0.9;
    H3.sword.visible = sword > 0 && t < 32.6;
    H3.sword.scale.y = Math.max(0.01, sword);
    const rise = ease(ph(4.9, 7)),
      die = ph(24.6, 28);
    D3.visible = t > 4.8 && die < 1;
    D3.position.y = -8 * (1 - rise) - die * 2;
    D3.scale.setScalar(Math.max(0.01, 1 - die));
    const open =
      Math.sin(ph(6.6, 8.3) * Math.PI) +
      [9.2, 16.2, 21].reduce(
        (n, s0) => n + Math.sin(ph(s0, s0 + 1.2) * Math.PI),
        0,
      );
    D3.jaw.rotation.x = open * 0.65;
    D3.head.rotation.x = -open * 0.2 + Math.sin(t * 1.7) * 0.06;
    for (const w of D3.wings)
      w.rotation.y = w.n * (-0.35 + Math.sin(t * 2.6) * 0.25);
    for (const s0 of [7.2])
      if (t > s0 && t < s0 + 0.7 && parts.length < N * 3)
        burst(
          2.6 - (t - s0) * (s0 < 9 ? 3 : 10),
          5.3 - (t - s0) * (s0 < 9 ? 0 : 3),
          1,
        );
    if (die > 0 && die < 0.9 && parts.length < N * 3)
      burst(5 + rnd(-2, 2), rnd(1, 5), 3);
    portal.visible = t > 32.6;
    portal.scale.setScalar(0.01 + ease(ph(32.6, 34)));
    portal.children.forEach((o, n) => {
      if (n < 3) o.rotation.z = t * (n % 2 ? 1.5 : -1);
    });
    amb.color.set(t > 4.8 && t < 25.5 ? 0xc9a0ff : 0x9fc4ff);
    sparks.position.y = Math.sin(t * 0.5) * 0.5;
    parts = parts.filter((q) => {
      q.l -= dt;
      if (q.l <= 0) {
        S.remove(q.o);
        q.o.material.dispose();
        return false;
      }
      q.o.position.x += q.v[0] * dt;
      q.o.position.y += q.v[1] * dt;
      q.o.position.z += q.v[2] * dt;
      return true;
    });
    R.render(S, C);
  }
  /* kilatan pindah dimensi: menyebar dari tengah, tutup intro saat layar putih */
  function warp() {
    if (document.querySelector(".awarp")) return;
    const f = document.createElement("div");
    f.className = "awarp";
    document.body.appendChild(f);
    noise(1.4, 200, 7000, 0.4);
    setTimeout(() => {
      finish();
      f.classList.add("gone");
      setTimeout(() => f.remove(), 1100);
    }, 950);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const raw = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    slow = raw > 0.03 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 40 && dpr > 0.75) {
      dpr = 0.75;
      size();
      slow = 0;
    }
    const dt = gated
      ? 0
      : Math.min(raw, 0.05) * (!rm && t > 23 && t < 23.9 ? 0.4 : 1);
    t += dt;
    while (!gated && ci < CUES.length && t >= CUES[ci][0]) CUES[ci++][1]();
    while (fi < FX.length && t >= FX[fi][0] && !gated) FX[fi++][1]();
    if (!live) return;
    tickHud();
    draw(dt, now);
  }

  /* kontrol */
  function size() {
    if (!R) return;
    R.setPixelRatio(dpr);
    R.setSize(innerWidth, innerHeight, false);
    C.aspect = innerWidth / innerHeight;
    C.updateProjectionMatrix();
  }
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };
  const vis = () => {
    if (!live) return;
    if (document.hidden) {
      stop();
      hush();
      clearTimeout(endT);
      if (ac) ac.suspend();
    } else {
      if (!P.mute && ac) ac.resume();
      if (!raf) raf = requestAnimationFrame(frame);
    }
  };
  const key = (e) => {
    if (e.key === "Escape") finish();
  };
  function cleanup() {
    live = false;
    hush();
    stop();
    if (R) {
      R.dispose();
      R = null;
    }
    clearTimeout(endT);
    removeEventListener("resize", size);
    removeEventListener("keydown", key);
    document.removeEventListener("visibilitychange", vis);
    parts = [];
    job = null;
  }
  function finish() {
    if (!live) return;
    cleanup();
    try {
      sessionStorage.setItem("gt_intro_seen", "1");
    } catch (e) {}
    if (ac) {
      ac.close();
      ac = null;
    }
    const sc = document.querySelector(".scene");
    if (sc) sc.inert = false;
    root.classList.add("out");
    dispatchEvent(new Event("gt:introdone"));
    endT = setTimeout(() => {
      document.documentElement.classList.remove("intro-on");
      root.className = "";
      root.innerHTML = "";
    }, 600);
  }
  function build() {
    cleanup();
    root.className = "";
    document.documentElement.classList.add("intro-on");
    root.innerHTML =
      '<canvas></canvas><div class="ahud"></div><div class="asub"></div><div class="atop"><button id="asn"></button><button id="ask">Skip Intro</button></div>';
    cv = root.querySelector("canvas");
    hud = root.querySelector(".ahud");
    sub = root.querySelector(".asub");
    live = true;
    t = 0;
    ci = 0;
    fi = 0;
    slow = 0;
    const weak =
      (navigator.deviceMemory || 8) <= 4 ||
      (navigator.hardwareConcurrency || 8) <= 4;
    N = rm ? 20 : weak || innerWidth < 700 ? 45 : 100;
    dpr = Math.min(devicePixelRatio || 1, weak ? 1 : 1.5);
    const b = root.querySelector("#asn"),
      label = () => (b.textContent = P.mute ? "Sound OFF" : "Sound ON");
    b.onclick = () => {
      P.mute = !P.mute;
      try {
        localStorage.setItem("gt_intro_prefs", JSON.stringify(P));
      } catch (e) {}
      if (P.mute) {
        hush();
        if (ac) ac.suspend();
      } else unlock();
      label();
    };
    label();
    root.querySelector("#ask").onclick = finish;
    root.onpointerdown = unlock;
    unlock();
    addEventListener("keydown", key);
    const sc = document.querySelector(".scene");
    if (sc) sc.inert = true;
    addEventListener("resize", size);
    document.addEventListener("visibilitychange", vis);
    gated = true;
    const gate = document.createElement("div");
    gate.className = "agate";
    gate.innerHTML =
      '<div class="acard"><h1>INFIRO</h1><p>Beyond the digital reality</p><div class="ameta"><span>System Awakening</span><span>' +
      net().toLowerCase() +
      '</span></div><button id="ago" disabled>Memuat dunia digital…</button><button id="aq" disabled>Masuk tanpa suara</button></div>';
    root.insertBefore(gate, root.querySelector(".atop"));
    const go = (mute) => {
      P.mute = mute;
      label();
      if (mute) hush();
      else {
        unlock();
        narrate("");
      }
      gate.remove();
      gated = false;
    };
    const q = (x) => gate.querySelector(x);
    q("#ago").onclick = () => go(false);
    q("#aq").onclick = () => go(true);
    const ready = () => {
      if (!live || !gate.isConnected) return;
      try {
        scene();
      } catch (e) {
        finish();
        return;
      } /* tanpa WebGL: langsung ke tablet */
      q("#ago").textContent = "▶  Mulai pengalaman";
      q("#ago").disabled = q("#aq").disabled = false;
      if (!document.hidden && !raf) raf = requestAnimationFrame(frame);
    };
    if (window.THREE) ready();
    else {
      const j = document.createElement("script");
      j.src = "assets/js/vendor/three.min.js";
      j.onload = ready;
      j.onerror = finish;
      document.head.appendChild(j);
    }
  }
  window.GTIntro = { play: build };
  if (document.documentElement.classList.contains("intro-on")) build();
})();
