(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    all = (s) => document.querySelectorAll(s);
  const lines = [
    "Halo! Selamat datang di INFIRO!",
    "Eh, kamu sudah tahu belum apa yang bisa dilakukan tablet ini?",
    "Namaku INFIRO! Aku akan menemanimu menjelajahi dunia tablet virtual ini.",
    "Ingin tahu apa saja yang bisa kamu lakukan di sini?",
    "Kamu bisa bermain game, menyimpan progres, bahkan membawa game buatanmu sendiri!",
    "Yuk, aku tunjukkan fitur-fitur menariknya!",
  ];
  let i = 0,
    t;
  const say = () => {
    clearInterval(t);
    $("#pose").src = `assets/img/pose-${i % 5}.jpg`;
    const s = lines[i++ % lines.length];
    let n = 0;
    t = setInterval(() => {
      $("#say").textContent = s.slice(0, ++n);
      if (n >= s.length) clearInterval(t);
    }, 28);
  };
  say();
  setTimeout(() => i === 1 && say(), 3500);
  $("#char").onclick = say;
  $("#char").onkeydown = (e) => {
    if (e.key === "Enter" && e.target.id === "char") say();
  };
  addEventListener(
    "scroll",
    () => $("nav").classList.toggle("s", scrollY > 20),
    { passive: true },
  );
  $("#burger").onclick = () => $("#menu").classList.toggle("open");
  all("#menu a").forEach(
    (a) => (a.onclick = () => $("#menu").classList.remove("open")),
  );
  /* Intro asli (intro.js) dipanggil oleh tablet.php; cukup reset penandanya. */
  let want = false;
  const enter = async () => {
    let u = null;
    try {
      u = (await api("auth/status")).user;
    } catch (e) {}
    if (!u) {
      await open("login");
      want = true;
      $("#err").textContent = "Masuk dulu ya, supaya tablet bisa dibuka.";
      return;
    }
    $("#dlg").close();
    $("#cine").classList.add("on");
    try {
      sessionStorage.removeItem("gt_intro_seen");
    } catch (e) {}
    setTimeout(() => (location.href = "tablet.php"), 2600);
  };
  addEventListener("pageshow", () => $("#cine").classList.remove("on"));
  all("[data-enter]").forEach((b) => (b.onclick = enter));
  const art = { login: "depan.png", register: "tiga-perempat.png" };
  const side = (m) => {
    const i = $("#dlg .side img");
    const src = "assets/img/pemandu/" + art[m];
    if (!i.src.endsWith(src)) i.src = src;
  };
  let csrf = "",
    dev = {},
    mode = "login";
  const api = async (p, body) => {
    const r = await fetch("api/index.php/" + p, {
      method: body ? "POST" : "GET",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": csrf },
      body: body && JSON.stringify(body),
    });
    const tx = await r.text();
    let j;
    try {
      j = JSON.parse(tx);
    } catch (e) {
      if (/<html|aes\.js/i.test(tx.slice(0, 400)) && !sessionStorage.gt_rl) {
        sessionStorage.gt_rl = "1";
        location.reload();
        await new Promise(() => {});
      }
      throw Error(
        "Hosting mengirim halaman keamanan, bukan data. Muat ulang halaman (Ctrl+F5 / tarik ke bawah) lalu coba lagi.",
      );
    }
    try {
      sessionStorage.removeItem("gt_rl");
    } catch (e) {}
    if (!r.ok || j.ok === false)
      throw Error(
        j.error?.message || j.error || j.message || "Permintaan gagal",
      );
    const d = j.data ?? j;
    if (d.csrf) csrf = d.csrf;
    return d;
  };
  const show = (m) => {
    mode = m;
    $("#dt").textContent = m === "login" ? "Login INFIRO" : "Buat akun INFIRO";
    all(".seg button").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.m === m),
    );
    $("#go").textContent = m === "login" ? "Masuk" : "Daftar";
    all(".reg").forEach((e) => (e.hidden = m !== "register"));
    all(".log").forEach((e) => (e.hidden = m !== "login"));
  };
  const profile = (u) => {
    $("#dt").textContent = "Profil";
    $("#authbox").hidden = true;
    const p = $("#prof");
    p.hidden = false;
    p.textContent = `${u.display_name} (@${u.username})`;
    const a = document.createElement("p"),
      b = document.createElement("button"),
      o = document.createElement("button");
    b.textContent = "Buka tablet";
    b.className = "pri";
    b.onclick = enter;
    o.textContent = "Logout";
    o.onclick = async () => {
      try {
        await api("auth/logout", {});
        location.reload();
      } catch (e) {
        $("#err").textContent = e.message;
      }
    };
    a.append(b, " ", o);
    p.append(a);
  };
  const open = async (m) => {
    want = false;
    side(m);
    $("#menu").classList.remove("open");
    $("#err").textContent = "";
    $("#authbox").hidden = false;
    $("#dlg .qk").hidden = true;
    $("#prof").hidden = true;
    show(m);
    $("#dlg").showModal();
    try {
      dev = await api("device");
      show(m);
      const st = await api("auth/status");
      if (st.user) profile(st.user);
    } catch (e) {
      $("#err").textContent = "Server belum bisa dihubungi: " + e.message;
    }
  };
  all("[data-auth]").forEach((b) => (b.onclick = () => open(b.dataset.auth)));
  $("#close").onclick = () => $("#dlg").close();
  all("[data-m]").forEach(
    (b) =>
      (b.onclick = () => {
        $("#err").textContent = "";
        show(b.dataset.m);
        side(b.dataset.m);
      }),
  );
  let prov = "";
  all("#dlg .soc button").forEach(
    (b) =>
      (b.onclick = () => {
        prov = b.dataset.p;
        all("#dlg .soc button").forEach((x) =>
          x.setAttribute("aria-pressed", x === b),
        );
        $("#dlg .qk").hidden = false;
        $("#dlg .qk input").focus();
      }),
  );
  const quick = async () => {
    $("#err").textContent = "";
    try {
      dev = await api("device");
      const r = await api("auth/quick", {
        provider: prov,
        email: $("#dlg .qk input").value,
      });
      profile(r.user);
      if (want) enter();
    } catch (x) {
      $("#err").textContent = x.message;
    }
  };
  $("#dlg .qk button").onclick = quick;
  $("#dlg .qk input").onkeydown = (e) => {
    if (e.key === "Enter") quick();
  };
  const rf = $("#rf");
  const loadReviews = async () => {
    try {
      const d = await api("reviews"),
        s = d.summary;
      $("#avg").textContent = +s.total
        ? `★ ${s.average} dari 5, ${s.total} ulasan`
        : "Belum ada ulasan. Jadilah yang pertama.";
      $("#rl").replaceChildren(
        ...d.reviews.map((v) => {
          const li = document.createElement("li");
          [
            ["b", v.name],
            ["span", "★".repeat(v.rating) + "☆".repeat(5 - v.rating)],
            ["p", v.comment],
            ["small", String(v.created_at).slice(0, 10)],
          ].forEach(([t, x]) => {
            const e = document.createElement(t);
            e.textContent = x;
            li.append(e);
          });
          return li;
        }),
      );
    } catch (e) {
      $("#avg").textContent = "Ulasan belum bisa dimuat.";
    }
  };
  rf.onsubmit = async (e) => {
    e.preventDefault();
    const b = rf.querySelector("button");
    b.disabled = true;
    try {
      await api("reviews", Object.fromEntries(new FormData(rf)));
      rf.reset();
      $("#rmsg").textContent = "Komentar terkirim. Terima kasih!";
      await loadReviews();
    } catch (x) {
      $("#rmsg").textContent = x.message;
    }
    b.disabled = false;
  };
  loadReviews();
  if (new URLSearchParams(location.search).has("login")) enter();
  const f = $("#f");
  $("#show").onchange = (e) =>
    [f.elements.password, f.elements.password2].forEach(
      (x) => (x.type = e.target.checked ? "text" : "password"),
    );
  f.elements.password.oninput = () => {
    const p = f.elements.password.value,
      n = [
        p.length >= 8,
        p.length >= 12,
        /[a-z]/.test(p) && /[A-Z]/.test(p),
        /\d/.test(p),
        /[^A-Za-z0-9]/.test(p),
      ].filter(Boolean).length;
    $("#m").value = n;
    $("#mt").textContent =
      "Kekuatan: " +
      ["kosong", "sangat lemah", "lemah", "sedang", "kuat", "sangat kuat"][n] +
      ". Pakai 12+ karakter, huruf besar-kecil, angka, dan simbol.";
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    $("#err").textContent = "";
    $("#go").disabled = true;
    try {
      if (mode === "register") {
        if (!d.agree) throw Error("Setujui aturan penggunaan dulu");
        if (d.password !== d.password2)
          throw Error("Konfirmasi password tidak sama");
      }
      dev = await api("device");
      if (mode === "register") {
        await api("auth/register", d);
        d.login = d.username;
      }
      const r = await api("auth/login", {
        login: d.login,
        password: d.password,
      });
      f.reset();
      profile(r.user);
      if (want) enter();
    } catch (x) {
      $("#err").textContent = x.message;
    }
    $("#go").disabled = false;
  };
})();
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches,
    q = (s) => [...document.querySelectorAll(s)],
    ind = document.getElementById("ind"),
    links = q("#menu a");
  let lenis;
  if (window.Lenis && !still) {
    lenis = new Lenis({ lerp: 0.09 });
    const raf = (t) => {
      lenis.raf(t);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }
  let cur;
  const move = (a) => {
    cur = a;
    if (!a) return (ind.style.opacity = 0);
    Object.assign(ind.style, {
      opacity: 1,
      width: a.offsetWidth + "px",
      height: a.offsetHeight + "px",
      transform: `translate(${a.offsetLeft}px,${a.offsetTop}px)`,
    });
  };
  links.forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      move(a);
      const el = document.querySelector(a.hash);
      lenis ? lenis.scrollTo(el, { offset: -70 }) : el.scrollIntoView();
      history.pushState(null, "", a.hash);
    }),
  );
  const io = new IntersectionObserver(
    (es) =>
      es.forEach(
        (e) =>
          e.isIntersecting &&
          move(links.find((a) => a.hash === "#" + e.target.id)),
      ),
    { rootMargin: "-45% 0px -50% 0px" },
  );
  q("header,section[id]").forEach((s) => io.observe(s));
  addEventListener("resize", () => move(cur));
  if (!window.Motion || still) return;
  const { animate, inView, scroll } = Motion;
  q(".card,details,article,h2").forEach((el) =>
    inView(
      el,
      () => {
        animate(el, { opacity: [0, 1], y: [36, 0] }, { duration: 0.7 });
      },
      { amount: 0.15 },
    ),
  );
  q(".stage>img,.hero-end").forEach((el) =>
    scroll(
      animate(
        el,
        el.closest("figure")
          ? { y: [-12, 12], scale: [1.14, 1.14] }
          : { y: [24, -24] },
        { ease: "linear" },
      ),
      { target: el.parentElement, offset: ["start end", "end start"] },
    ),
  );
})();
