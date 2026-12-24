(() => {
  "use strict";
  /* Pemandu "Temani aku": satu bagian halaman = satu gambar (tidak ganti-ganti sudut),
   balon kata besar dengan sorotan kata yang sedang dibaca, suara cewek Indonesia (Gadis Neural). */
  const IMG = "assets/img/pemandu/",
    AUD = "assets/audio/voice/pemandu/";
  const S = [
    ["home", "Home", "home"],
    ["about", "About", "about"],
    ["tour", "Tampilan", "tour"],
    ["features", "Fitur", "features"],
    ["games", "Games", "games"],
    ["dev", "Developer", "tiga-perempat"],
    ["tutorial", "Tutorial", "depan"],
    ["faq", "FAQ", "faq"],
  ];
  let T = {};
  try {
    T = JSON.parse(document.getElementById("gtext").textContent);
  } catch (e) {}
  const syn = "speechSynthesis" in window ? speechSynthesis : null;
  const $ = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h != null) e.innerHTML = h;
    return e;
  };
  const box = $("div", "", ""),
    btn = $("button", "", "");
  box.id = "guide";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Pemandu INFIRO");
  box.innerHTML =
    '<div class="gc"><div class="gpic"><img alt="Pemandu INFIRO"></div><div class="gbub"><div class="gnm"><b>Kak INFIRO</b><span id="gstep"></span><button type="button" data-k="m" id="gmute" aria-label="Suara nyala atau mati" title="Suara nyala/mati">🔊</button></div><p id="gtxt" aria-live="polite"></p></div></div><div class="gbt"><button type="button" data-k="-1">‹ Kembali</button><button type="button" data-k="0">↻ Ulangi</button><button type="button" data-k="1" class="gnext">Lanjut ›</button><button type="button" data-k="x" aria-label="Tutup">✕</button></div>';
  btn.id = "gbtn";
  btn.type = "button";
  btn.setAttribute("aria-label", "Temani aku");
  btn.innerHTML =
    '<img src="' +
    IMG +
    'logo.png" alt="" width="52" height="52"><span>Temani aku</span>';
  document.body.append(box, btn);
  const img = box.querySelector(".gpic img"),
    p = box.querySelector("#gtxt"),
    stp = box.querySelector("#gstep"),
    mb = box.querySelector("#gmute");
  let i = 0,
    el = null,
    au = null,
    tm = null,
    tok = 0,
    muted = false,
    manifest = {},
    voices = [];
  try {
    muted = localStorage.getItem("infiro_guide_mute") === "1";
  } catch (e) {}
  const setMute = () => {
    mb.textContent = muted ? "🔇" : "🔊";
    mb.setAttribute("aria-pressed", muted);
  };
  setMute();
  fetch(AUD + "manifest.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : {}))
    .then((m) => (manifest = m || {}))
    .catch(() => {});
  const load = () => {
    voices = syn ? syn.getVoices() : [];
  };
  load();
  if (syn && syn.addEventListener) syn.addEventListener("voiceschanged", load);
  /* Suara cewek: Gadis (neural) > suara neural/natural id-ID lain > suara id-ID bukan cowok > id-ID apa saja (nada dinaikkan). */
  const pick = () => {
    const id = voices.filter(
      (v) => /^id([-_]|$)/i.test(v.lang) || /indonesia/i.test(v.name),
    );
    const male = /andika|ardi|\bmale\b|pria|laki/i;
    let v = id.find((v) => /gadis/i.test(v.name));
    if (v) return { v, pitch: 1, rate: 1 };
    v = id.find(
      (v) => /natural|neural|online/i.test(v.name) && !male.test(v.name),
    );
    if (v) return { v, pitch: 1, rate: 1 };
    v = id.find((v) => !male.test(v.name));
    if (v) return { v, pitch: 1.12, rate: 0.97 };
    return { v: id[0] || null, pitch: 1.3, rate: 0.97 };
  };
  const esc = (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c];
  const words = (t) =>
    t
      .split(/(\s+)/)
      .map((w) =>
        !w || /^\s+$/.test(w)
          ? w
          : '<span class="w">' + w.replace(/[&<>]/g, esc) + "</span>",
      )
      .join("");
  const stopVoice = () => {
    tok++;
    clearTimeout(tm);
    if (au) {
      au.onended = au.onerror = au.onloadedmetadata = null;
      au.pause();
      au = null;
    }
    if (syn) syn.cancel();
    box.classList.remove("talk");
  };
  const mark = (n) => {
    const w = p.querySelectorAll(".w");
    w.forEach((x, k) => x.classList.toggle("on", k === n));
  };
  const done = (my) => {
    if (my !== tok) return;
    box.classList.remove("talk");
    p.querySelectorAll(".w.on").forEach((x) => x.classList.remove("on"));
  };
  const speak = (id, text) => {
    const my = ++tok;
    if (muted || !text) return;
    box.classList.add("talk");
    const ws = [...text.matchAll(/\S+/g)].map((m) => m.index);
    const byTime = (dur) => {
      const tot = text.length;
      let k = 0;
      const t0 = performance.now();
      (function step() {
        if (my !== tok) return;
        const f = Math.min(1, (performance.now() - t0) / 1000 / dur);
        while (k + 1 < ws.length && ws[k + 1] / tot <= f) k++;
        mark(k);
        if (f < 1) tm = setTimeout(step, 80);
      })();
    };
    const tts = () => {
      if (my !== tok) return;
      if (!syn) {
        box.classList.remove("talk");
        return;
      }
      const go = () => {
        if (my !== tok) return;
        const { v, pitch, rate } = pick(),
          u = new SpeechSynthesisUtterance(text);
        u.lang = "id-ID";
        if (v) u.voice = v;
        u.pitch = pitch;
        u.rate = rate;
        u.onboundary = (e) => {
          if (my !== tok || (e.name && e.name !== "word")) return;
          let k = 0;
          while (k + 1 < ws.length && ws[k + 1] <= e.charIndex) k++;
          mark(k);
        };
        u.onend = u.onerror = () => done(my);
        syn.cancel();
        syn.speak(u);
      };
      if (voices.length) go();
      else {
        load();
        voices.length
          ? go()
          : setTimeout(() => {
              load();
              go();
            }, 350);
      }
    };
    if (manifest[id] === text) {
      const a = new Audio(AUD + id + ".mp3");
      au = a;
      a.preload = "auto";
      a.onloadedmetadata = () => byTime(a.duration || text.length / 14);
      a.onended = () => done(my);
      a.onerror = () => {
        if (au === a) {
          au = null;
          tts();
        }
      };
      const pr = a.play();
      if (pr && pr.catch)
        pr.catch(() => {
          if (au === a) {
            au = null;
            tts();
          }
        });
    } else tts();
  };
  const show = () => {
    stopVoice();
    const [id, name, pic] = S[i],
      text = T[id] || "";
    if (el) el.classList.remove("spot");
    el = document.getElementById(id);
    if (el) {
      el.classList.add("spot");
      el.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion:reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    }
    const src = IMG + pic + ".png";
    if (!img.src.endsWith(src)) {
      img.classList.add("sw");
      setTimeout(() => {
        img.src = src;
        img.classList.remove("sw");
      }, 160);
    }
    p.innerHTML = words(text);
    stp.textContent = name + " · " + (i + 1) + "/" + S.length;
    box.querySelector(".gnext").textContent =
      i === S.length - 1 ? "Selesai ✓" : "Lanjut ›";
    speak(id, text);
  };
  const close = () => {
    stopVoice();
    if (el) el.classList.remove("spot");
    box.hidden = true;
    btn.hidden = false;
    document.body.classList.remove("guide-on");
  };
  btn.onclick = () => {
    box.hidden = false;
    btn.hidden = true;
    document.body.classList.add("guide-on");
    i = 0;
    img.src = IMG + S[0][2] + ".png";
    show();
  };
  box.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.k;
    if (k === "m") {
      muted = !muted;
      try {
        localStorage.setItem("infiro_guide_mute", muted ? "1" : "0");
      } catch (x) {}
      setMute();
      if (muted) stopVoice();
      else speak(S[i][0], T[S[i][0]] || "");
      return;
    }
    if (k === "x") return close();
    if (k === "0") return show();
    if (i + +k >= S.length) return close();
    i = Math.max(0, i + +k);
    show();
  };
  document.addEventListener("click", (e) => {
    if (!box.hidden && e.target.closest("[data-enter],[data-auth]")) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !box.hidden) close();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopVoice();
  });
  addEventListener("pagehide", stopVoice);
})();
