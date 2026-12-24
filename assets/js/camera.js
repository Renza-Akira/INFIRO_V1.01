/* INFIRO Camera: mode (Foto/Potret/Malam), template filter, HDR, flash, ISO, kecerahan, rasio, timer 3-10 dtk. Efek = CSS filter di pratinjau & ctx.filter saat menyimpan. */
(() => {
  "use strict";
  const FILT = {
    normal: ["Normal", ""],
    vivid: ["Cerah", "saturate(1.5) contrast(1.1)"],
    mono: ["Mono", "grayscale(1) contrast(1.1)"],
    sepia: ["Sepia", "sepia(.85)"],
    cool: ["Dingin", "hue-rotate(-18deg) saturate(1.15) brightness(1.03)"],
    warm: ["Hangat", "sepia(.3) saturate(1.3) hue-rotate(-8deg)"],
    vintage: [
      "Vintage",
      "sepia(.45) contrast(.9) brightness(1.08) saturate(.85)",
    ],
    drama: ["Dramatis", "contrast(1.35) saturate(1.1) brightness(.92)"],
    fade: ["Pudar", "contrast(.85) brightness(1.12) saturate(.8)"],
    noir: ["Noir", "grayscale(1) contrast(1.5) brightness(.9)"],
  };
  const ASP = { Penuh: 0, "4:3": 4 / 3, "16:9": 16 / 9, "1:1": 1 },
    ISO = [100, 200, 400, 800, 1600, 3200],
    TIM = [0, 3, 5, 7, 10],
    FL = ["off", "auto", "on"];
  const FLN = { off: "Mati", auto: "Auto", on: "Nyala" };
  let S = {
    flash: "off",
    hdr: false,
    timer: 0,
    asp: "Penuh",
    filt: "normal",
    mode: "foto",
    iso: 100,
    ev: 0,
    grid: false,
    mirror: true,
  };
  try {
    Object.assign(S, JSON.parse(localStorage.getItem("gt_cam2") || "{}"));
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem("gt_cam2", JSON.stringify(S));
    } catch (e) {}
  };

  async function mount(el, deps) {
    let stream = null,
      facing = "user",
      thumb = "",
      busy = false,
      cdT = 0,
      torchOn = false;
    el.innerHTML = `<div class="gcam"><div class="gci"><div class="ctop"><button id="cfl"></button><button id="chd">HDR</button><button id="ctm"></button><button id="cas"></button><button id="cst" aria-label="Pengaturan kamera">⚙</button></div>
<div class="cstage"><div class="cview" id="cvw"><video id="cvid" autoplay playsinline muted></video><div class="cpo"></div><div class="cgrid"></div><div class="cfx" id="cfx"></div><div class="ccd" id="ccd"></div></div><p class="cmsg" id="cmsg"></p></div>
<div class="cflt" id="cflt" hidden>${Object.entries(FILT)
      .map(
        ([k, v]) =>
          `<button data-f="${k}"><i style="filter:${v[1] || "none"}"></i>${v[0]}</button>`,
      )
      .join("")}</div>
<div class="cside"><div class="cmod" id="cmod"><button data-m="malam">MALAM</button><button data-m="foto">FOTO</button><button data-m="potret">POTRET</button><button id="ctp">TEMPLATE</button></div>
<div class="cbar"><button class="cth" id="cth" aria-label="Galeri"></button><button class="cshut" id="cshut" aria-label="Ambil foto"></button><button class="cflip" id="cfp" aria-label="Balik kamera">⟲</button></div></div>
<div class="csheet" id="csh"><div class="csh"><b>Pengaturan Kamera</b><button id="csx">×</button></div>
<div class="cgp"><span>Rasio</span><div data-g="asp">${Object.keys(ASP)
      .map((k) => `<button data-v="${k}">${k}</button>`)
      .join("")}</div></div>
<div class="cgp"><span>Timer</span><div data-g="timer">${TIM.map((k) => `<button data-v="${k}">${k ? k + " dtk" : "Mati"}</button>`).join("")}</div></div>
<div class="cgp"><span>Flash</span><div data-g="flash">${FL.map((k) => `<button data-v="${k}">${FLN[k]}</button>`).join("")}</div></div>
<div class="cgp"><span>ISO <b id="cisv"></b></span><input type="range" id="ciso" min="0" max="5" step="1"></div>
<div class="cgp"><span>Kecerahan <b id="cevv"></b></span><input type="range" id="cev" min="-2" max="2" step=".5"></div>
<div class="cgp"><span>Lainnya</span><div><button id="chdr2">HDR</button><button id="cgr">Garis bantu</button><button id="cmi">Cermin selfie</button><button id="crs">Reset</button></div></div></div></div></div>`;
    const $ = (s) => el.querySelector(s),
      $$ = (s) => [...el.querySelectorAll(s)],
      v = $("#cvid");
    const filt = (extra = 1) => {
      // gabungan ISO + kecerahan + HDR + mode malam + template
      let b = (1 + S.ev * 0.18) * (1 + Math.log2(S.iso / 100) * 0.12) * extra,
        c = 1 + Math.log2(S.iso / 100) * 0.03,
        s = 1;
      if (S.hdr) {
        c *= 1.12;
        s *= 1.15;
        b *= 1.03;
      }
      if (S.mode === "malam") {
        b *= 1.35;
        c *= 1.08;
        s *= 0.95;
      }
      return `brightness(${b.toFixed(2)}) contrast(${c.toFixed(2)}) saturate(${s.toFixed(2)}) ${FILT[S.filt][1]}`;
    };
    const ratio = () => {
      const st = $(".cstage"),
        W = st.clientWidth,
        H = st.clientHeight;
      let r = ASP[S.asp] || W / H || 1.33;
      if (H > W && r > 1) r = 1 / r;
      return r;
    };
    const fit = () => {
      const st = $(".cstage"),
        W = st.clientWidth - (S.asp === "Penuh" ? 0 : 16),
        H = st.clientHeight - (S.asp === "Penuh" ? 0 : 16);
      if (W < 20 || H < 20) return;
      const r = ratio();
      let w = W,
        h = w / r;
      if (h > H) {
        h = H;
        w = h * r;
      }
      const vw = $("#cvw");
      vw.style.width = Math.floor(w) + "px";
      vw.style.height = Math.floor(h) + "px";
    };
    const ui = () => {
      v.style.filter = filt();
      v.style.transform = facing === "user" && S.mirror ? "scaleX(-1)" : "none";
      $("#cvw").classList.toggle("po", S.mode === "potret");
      $("#cvw").classList.toggle("gr", S.grid);
      $("#cfl").textContent = "⚡ " + FLN[S.flash];
      $("#cfl").classList.toggle("on", S.flash !== "off");
      $("#chd").classList.toggle("on", S.hdr);
      $("#chdr2").classList.toggle("on", S.hdr);
      $("#ctm").textContent = "⏱ " + (S.timer ? S.timer + " dtk" : "Mati");
      $("#ctm").classList.toggle("on", S.timer > 0);
      $("#cas").textContent = S.asp;
      $$("[data-m]").forEach((b) =>
        b.classList.toggle("on", b.dataset.m === S.mode),
      );
      $$("[data-f]").forEach((b) =>
        b.classList.toggle("on", b.dataset.f === S.filt),
      );
      $$("[data-g]").forEach((g) =>
        g
          .querySelectorAll("button")
          .forEach((b) =>
            b.classList.toggle("on", String(S[g.dataset.g]) === b.dataset.v),
          ),
      );
      $("#ciso").value = ISO.indexOf(S.iso);
      $("#cisv").textContent = S.iso;
      $("#cev").value = S.ev;
      $("#cevv").textContent = (S.ev > 0 ? "+" : "") + S.ev;
      $("#cgr").classList.toggle("on", S.grid);
      $("#cmi").classList.toggle("on", S.mirror);
      $("#ctp").classList.toggle("on", !$("#cflt").hidden);
      fit();
      save();
    };
    const start = async (face) => {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: face,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      facing = face;
      v.srcObject = stream;
      deps.setStream(stream);
      ui();
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $("#cmsg").textContent =
        "Browser tidak mendukung kamera (butuh localhost atau HTTPS).";
      return null;
    }
    try {
      await start("user");
    } catch (e) {
      $("#cmsg").textContent = "Kamera tidak tersedia atau izin ditolak.";
      ui();
      return null;
    }
    if (window.ResizeObserver) new ResizeObserver(fit).observe($(".cstage"));
    const dark = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const x = c.getContext("2d");
      x.drawImage(v, 0, 0, 16, 16);
      const d = x.getImageData(0, 0, 16, 16).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4)
        s += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      return s / 256 < 70;
    };
    const torch = async (on) => {
      try {
        const t = stream.getVideoTracks()[0];
        if (t.getCapabilities && t.getCapabilities().torch) {
          await t.applyConstraints({ advanced: [{ torch: on }] });
          return true;
        }
      } catch (e) {}
      return false;
    };
    const shutterFx = () => {
      const f = $("#cfx");
      f.classList.remove("go");
      void f.offsetWidth;
      f.classList.add("go");
      deps.snd && deps.snd(1200, 0.05);
    };
    async function snap() {
      if (!v.videoWidth) throw new Error("Kamera belum siap");
      const useFlash = S.flash === "on" || (S.flash === "auto" && dark());
      let boost = 1;
      if (useFlash) {
        if (facing === "user" || !(torchOn = await torch(true))) {
          $("#cfx").classList.add("white");
          boost = 1.14;
        }
        await new Promise((r) => setTimeout(r, 220));
      }
      shutterFx();
      const vw = v.videoWidth,
        vh = v.videoHeight,
        r = ratio();
      let cw = vw,
        ch = vw / r;
      if (ch > vh) {
        ch = vh;
        cw = vh * r;
      }
      const sx = (vw - cw) / 2,
        sy = (vh - ch) / 2,
        c = document.createElement("canvas");
      c.width = Math.round(cw);
      c.height = Math.round(ch);
      const x = c.getContext("2d");
      if (facing === "user" && S.mirror) {
        x.translate(c.width, 0);
        x.scale(-1, 1);
      }
      const draw = () =>
          x.drawImage(v, sx, sy, cw, ch, 0, 0, c.width, c.height),
        F = filt(boost);
      if (S.mode === "potret") {
        x.filter = F + ` blur(${Math.max(4, c.width / 150)}px)`;
        draw();
        x.save();
        x.beginPath();
        x.ellipse(
          c.width / 2,
          c.height * 0.48,
          c.width * 0.31,
          c.height * 0.43,
          0,
          0,
          6.283,
        );
        x.clip();
        x.filter = F;
        draw();
        x.restore();
      } else {
        x.filter = F;
        draw();
      }
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.filter = "none";
      if (S.iso > 800) {
        const n = document.createElement("canvas");
        n.width = n.height = 128;
        const nx = n.getContext("2d"),
          id = nx.createImageData(128, 128);
        for (let i = 0; i < id.data.length; i += 4) {
          const g = Math.random() * 255;
          id.data[i] = id.data[i + 1] = id.data[i + 2] = g;
          id.data[i + 3] = 255;
        }
        nx.putImageData(id, 0, 0);
        x.globalAlpha = ((S.iso - 400) / 2800) * 0.12;
        x.fillStyle = x.createPattern(n, "repeat");
        x.fillRect(0, 0, c.width, c.height);
        x.globalAlpha = 1;
      }
      if (torchOn) {
        await torch(false);
        torchOn = false;
      }
      $("#cfx").classList.remove("white");
      const b = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
      await deps.upload(
        new File([b], "camera-" + Date.now() + ".jpg", { type: "image/jpeg" }),
      );
      thumb = URL.createObjectURL(b);
      $("#cth").style.backgroundImage = `url(${thumb})`;
      deps.toast("Foto disimpan ke Galeri");
    }
    const countdown = (n) =>
      new Promise((res, rej) => {
        const cd = $("#ccd");
        let k = n;
        cdT = 1;
        const tick = () => {
          if (!cdT) {
            cd.textContent = "";
            return rej(new Error("Timer dibatalkan"));
          }
          if (k <= 0) {
            cd.textContent = "";
            cdT = 0;
            return res();
          }
          cd.textContent = k;
          deps.snd && deps.snd(k <= 3 ? 900 : 600, 0.08);
          k--;
          setTimeout(tick, 1000);
        };
        tick();
      });
    el.onclick = async (e) => {
      const t = e.target.closest("button");
      if (!t) return;
      try {
        const id = t.id,
          d = t.dataset;
        if (id === "cfl") S.flash = FL[(FL.indexOf(S.flash) + 1) % 3];
        else if (id === "chd" || id === "chdr2") S.hdr = !S.hdr;
        else if (id === "ctm")
          S.timer = TIM[(TIM.indexOf(S.timer) + 1) % TIM.length];
        else if (id === "cas") {
          const k = Object.keys(ASP);
          S.asp = k[(k.indexOf(S.asp) + 1) % k.length];
        } else if (id === "cst") $("#csh").classList.add("on");
        else if (id === "csx") $("#csh").classList.remove("on");
        else if (id === "ctp") $("#cflt").hidden = !$("#cflt").hidden;
        else if (id === "cgr") S.grid = !S.grid;
        else if (id === "cmi") S.mirror = !S.mirror;
        else if (id === "crs")
          S = Object.assign(S, {
            flash: "off",
            hdr: false,
            timer: 0,
            asp: "Penuh",
            filt: "normal",
            mode: "foto",
            iso: 100,
            ev: 0,
            grid: false,
            mirror: true,
          });
        else if (id === "cth") deps.gallery();
        else if (id === "cfp") {
          await start(facing === "user" ? "environment" : "user").catch(() => {
            deps.toast("Kamera lain tidak tersedia", 1);
            return start(facing);
          });
        } else if (d.m) S.mode = d.m;
        else if (d.f) S.filt = d.f;
        else if (d.v !== undefined) {
          const g = t.parentElement.dataset.g;
          S[g] = g === "timer" ? +d.v : d.v;
        } else if (id === "cshut") {
          if (cdT) {
            cdT = 0;
            return;
          }
          if (busy) return;
          busy = true;
          $("#cshut").classList.add("busy");
          try {
            if (S.timer) await countdown(S.timer);
            await snap();
          } finally {
            busy = false;
            cdT = 0;
            $("#cshut").classList.remove("busy");
          }
          return;
        }
        ui();
      } catch (x) {
        if (x.message !== "Timer dibatalkan") deps.toast(x.message, 1);
      }
    };
    el.oninput = (e) => {
      if (e.target.id === "ciso") S.iso = ISO[+e.target.value];
      else if (e.target.id === "cev") S.ev = +e.target.value;
      ui();
    };
    return stream;
  }
  window.GTCamera = { mount };
})();
