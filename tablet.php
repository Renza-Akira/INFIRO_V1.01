<?php require __DIR__ . '/app/bootstrap.php';
sec_headers(true); ?>
<!doctype html>
<html lang="id">

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>INFIRO</title>
    <link rel="stylesheet" href="assets/css/os.css?v=<?= filemtime(__DIR__ . '/assets/css/os.css') ?>">
    <link rel="stylesheet" href="assets/css/infiro.css?v=<?= filemtime(__DIR__ . '/assets/css/infiro.css') ?>">
    <link rel="stylesheet" href="assets/css/awakening.css?v=<?= filemtime(__DIR__ . '/assets/css/awakening.css') ?>">
    <script nonce="<?= csp_nonce() ?>">
        try {
            if (!sessionStorage.gt_intro_seen && localStorage.gt_intro_on !== '0') document.documentElement.classList.add('intro-on')
        } catch (e) {}
        setTimeout(function() {
            if (!window.GTIntro) document.documentElement.classList.remove('intro-on')
        }, 3000)
    </script>
    <link rel="stylesheet" href="assets/css/device.css?v=<?= filemtime(__DIR__ . '/assets/css/device.css') ?>">
    <link rel="stylesheet" href="assets/css/infiro-store.css?v=<?= filemtime(__DIR__ . '/assets/css/infiro-store.css') ?>">
    <link rel="stylesheet" href="assets/css/neu-apps.css?v=<?= filemtime(__DIR__ . '/assets/css/neu-apps.css') ?>">
</head>

<body data-dev="tablet" data-theme="dark" data-wp="dusk" data-icon="medium" data-anim="1">
    <script nonce="<?= csp_nonce() ?>">
        try {
            document.body.dataset.dev = localStorage.gt_device || "tablet"
        } catch (e) {}
    </script>
    <div id="dn" hidden role="dialog" aria-modal="true" aria-label="Saran tampilan">
        <div><b>Gunakan layar desktop</b>
            <p>Tampilan tablet paling pas di laptop atau PC. Di HP, aktifkan “Situs desktop” dan putar ke posisi mendatar. Kalau tidak bisa, tekan tombol di bawah: layar sudah dikecilkan supaya utuh dan tetap bisa diklik.</p><button id="dnok">Pas-kan layar penuh</button>
        </div>
    </div>
    <style>
        #dn {
            position: fixed;
            inset: 0;
            z-index: 999;
            background: #070B18ee;
            display: grid;
            place-items: center;
            padding: 5vw;
            color: #fff;
            text-align: center;
            font: 30px/1.5 system-ui
        }

        #dn[hidden] {
            display: none
        }

        #dn>div {
            max-width: 820px
        }

        #dn button {
            font: 700 32px system-ui;
            padding: 22px 34px;
            border: 0;
            border-radius: 18px;
            background: #53DFFF;
            color: #070B18
        }

        #af .soc {
            display: flex;
            gap: 6px
        }

        #af .soc button {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 6px
        }

        #af .bi {
            width: 18px;
            height: 18px;
            flex: none
        }

        #af [hidden] {
            display: none !important
        }

        #af .qk {
            display: grid;
            gap: 6px
        }

        #af {
            max-height: 96%;
            overflow: auto
        }
    </style>
    <script nonce="<?= csp_nonce() ?>">
        (() => {
            const small = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 1000;
            if (!small && innerWidth >= 900) return;
            const d = document.getElementById('dn'),
                mv = document.querySelector('meta[name=viewport]');
            const port = () => matchMedia('(orientation:portrait)').matches;
            /* HP/tablet kecil tegak: bingkai tablet POTRET dengan lebar logis 820px (tombol PIN besar). Mendatar: lebar logis 1280px seperti sebelumnya. */
            const fit = () => {
                if (!small) return;
                if (port()) {
                    mv.content = 'width=820,viewport-fit=cover';
                    d.hidden = true;
                    return
                }
                const land = true,
                    a = Math.max(screen.width, screen.height),
                    b = Math.min(screen.width, screen.height),
                    r = a / b;
                mv.content = 'width=' + Math.round(Math.max(1280, 800 * r));
                let seen = false;
                try {
                    seen = sessionStorage.gt_dn === '1'
                } catch (e) {}
                d.hidden = seen
            };
            if (!small) d.hidden = false;
            fit();
            addEventListener('orientationchange', () => setTimeout(fit, 200));
            addEventListener('resize', () => {
                if (small) fit()
            });
            document.getElementById('dnok').onclick = () => {
                d.hidden = true;
                try {
                    sessionStorage.gt_dn = '1'
                } catch (e) {}
                try {
                    const p = document.documentElement.requestFullscreen();
                    p && p.catch(() => {})
                } catch (e) {}
            }
        })()
    </script>
    <div id="intro" aria-label="INFIRO intro"></div>
    <div class="scene">
        <div class="tablet" id="tablet">
            <div class="screen" id="screen">
                <div id="ui">
                    <div id="shell">
                        <header id="status">
                            <div class="brand"><svg viewBox="0 0 32 32" width="30" height="30">
                                    <path d="M16 2l12 8v12l-12 8-12-8V10z" fill="none" stroke="#a78bfa" stroke-width="2.4" />
                                    <path d="M13 10h6v12h-6z" fill="#60a5fa" />
                                </svg>INFIRO</div>
                            <label id="sbox"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#9fb0d9" stroke-width="2">
                                    <circle cx="11" cy="11" r="7" />
                                    <path d="M20 20l-4-4" />
                                </svg><input id="q" placeholder="Cari aplikasi, game, atau file..."></label>
                            <div id="sr"><button id="wfb" title="Wi-Fi"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
                                        <path d="M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0M12 20h.01" />
                                    </svg></button>
                                <button id="batt" title="Pengisian daya"><b id="bpct">100%</b><svg viewBox="0 0 30 14" width="34" height="16">
                                        <rect x="1" y="1" width="25" height="12" rx="3" fill="none" stroke="#fff" stroke-width="1.5" />
                                        <rect id="bfill" x="3" y="3" width="21" height="8" rx="1.5" fill="#34d399" />
                                        <rect x="27" y="4.5" width="2" height="5" rx="1" fill="#fff" />
                                    </svg></button>
                                <b id="clock"></b><span id="av"><svg viewBox="0 0 24 24" width="22" height="22" fill="#fff">
                                        <circle cx="12" cy="8" r="4" />
                                        <path d="M4 21c0-5 4-7 8-7s8 2 8 7z" />
                                    </svg></span><span id="who" class="sm"></span>
                            </div>
                        </header>
                        <div id="body">
                            <nav id="side"></nav>
                            <main id="desk">
                                <div id="row1">
                                    <section class="widget">
                                        <div>
                                            <div id="wtime"></div>
                                            <div id="wdate"></div>
                                        </div>
                                        <div class="wx"><b id="wtemp">--°C</b><small id="wcond">Memuat…</small><small id="wsub"></small></div>
                                    </section>
                                    <section id="cont">
                                        <div id="cart"></div>
                                        <div class="co"><small id="ctl">Continue Playing</small><b id="cname">-</b></div><span class="pl">▶</span>
                                    </section>
                                </div>
                                <div id="icons"></div>
                            </main>
                            <aside id="right">
                                <section class="card" id="pc">
                                    <div class="pav"><svg viewBox="0 0 24 24" width="34" height="34" fill="#fff">
                                            <circle cx="12" cy="8" r="4" />
                                            <path d="M4 21c0-5 4-7 8-7s8 2 8 7z" />
                                        </svg></div>
                                    <div class="pi"><b id="pname">-</b><small id="plv">Level 1</small>
                                        <div class="xb"><i id="pxp"></i></div><small id="pxt">0 / 50 XP</small>
                                    </div>
                                </section>
                                <section class="card"><b id="qh">Quick Settings</b>
                                    <div id="qs"></div><small class="sm">Wi-Fi, Bluetooth, Airplane: simulasi</small>
                                </section>
                                <section class="card" id="nf"></section>
                            </aside>
                        </div>
                        <nav id="dock"><button id="brec" title="Aplikasi terbaru"><svg viewBox="0 0 24 24" width="26" height="26" fill="#fff">
                                    <rect x="4" y="4" width="6" height="6" rx="1.5" />
                                    <rect x="14" y="4" width="6" height="6" rx="1.5" />
                                    <rect x="4" y="14" width="6" height="6" rx="1.5" />
                                    <rect x="14" y="14" width="6" height="6" rx="1.5" />
                                </svg></button>
                            <button id="bhome" title="Home"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round">
                                    <path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6" />
                                </svg></button>
                            <button id="bback" title="Back"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round">
                                    <path d="M20 12H5M11 6l-6 6 6 6" />
                                </svg></button><span class="dv"></span><span id="dapps"></span>
                        </nav>
                        <div id="badge"><b>INFIRO</b><small>Play. Save. Repeat.</small></div>
                    </div>
                    <section id="win" hidden>
                        <div class="wh"><b id="wt"></b><span><button id="wmin" title="Minimalkan">–</button><button id="wx" title="Tutup">×</button></span></div>
                        <div id="wb"></div>
                    </section>
                    <aside id="recent" hidden></aside>
                    <nav id="gnav" hidden><span class="gnc"><button id="grec" title="Aplikasi terbaru"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">
                                    <path d="M7 5v14M12 5v14M17 5v14" />
                                </svg></button><button id="ghome" title="Beranda"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.2">
                                    <circle cx="12" cy="12" r="7" />
                                </svg></button><button id="gback" title="Kembali ke Pustaka Game"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M15 5l-7 7 7 7" />
                                </svg></button></span>
                        <span class="gx"><button id="grot" title="Putar tablet (portrait/landscape)"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M20 12a8 8 0 10-3 6.2M20 5v5h-5" />
                                </svg></button><button id="gfs" title="Layar penuh browser"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
                                    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                                </svg></button></span>
                    </nav>
                    <div id="mini" hidden role="region" aria-label="Pemutar musik"><button id="mmt" title="Buka Musik" type="button"></button><button id="mmv" title="Sebelumnya" type="button">⏮</button><button id="mmp" title="Putar/Jeda" type="button">⏸</button><button id="mmn" title="Berikutnya" type="button">⏭</button><button id="mmx" title="Tutup musik" type="button">✕</button></div>
                    <section id="auth" hidden>
                        <form id="af">
                            <div class="brand big">INFIRO</div>
                            <p class="sm">Your Virtual Tablet. Your Games. Your Progress.</p>
                            <div class="tabs"><button type="button" id="tl" class="on">Login</button><button type="button" id="tr">Register</button></div>
                            <div id="fl"><input name="login" placeholder="Username atau email" autocomplete="username"><input name="password" type="password" placeholder="Password" autocomplete="current-password"></div>
                            <div id="fr" hidden><input name="username" placeholder="Username"><input name="email" type="email" placeholder="Email"><input name="display_name" placeholder="Nama tampilan"><input name="password" type="password" placeholder="Password (min. 8)" autocomplete="new-password"><input name="password2" type="password" placeholder="Konfirmasi password" autocomplete="new-password"><label class="sm"><input name="agree" type="checkbox"> Saya menyetujui aturan penggunaan</label></div>
                            <button class="pri" id="sub">Masuk</button>
                            <div id="fsoc">
                                <p class="sm">Belum punya akun? Register terlebih dahulu di tab Register.</p>
                                <p class="sm">Atau masuk dengan:</p>
                                <div class="soc"><button type="button" data-p="google"><img class="bi" src="assets/img/icons/google.svg" alt="" width="18" height="18">Google</button><button type="button" data-p="facebook"><img class="bi" src="assets/img/icons/facebook.svg" alt="" width="18" height="18">Facebook</button><button type="button" data-p="microsoft"><img class="bi" src="assets/img/icons/microsoft.svg" alt="" width="18" height="18">Microsoft</button></div>
                                <div class="qk" hidden><input type="email" placeholder="Email kamu" aria-label="Email"><button type="button" class="pri">Lanjutkan tanpa password</button><small>Belum terhubung ke server penyedia, email tidak diverifikasi. Akun ini hanya bisa dibuka lagi dari perangkat ini.</small></div>
                            </div>
                        </form>
                    </section>
                    <section id="lock" hidden class="dim">
                        <div class="brand">INFIRO</div>
                        <div id="lt"></div>
                        <div id="ld"></div>
                        <div id="lmsg"></div>
                        <div id="lpick" hidden></div>
                        <p id="lhint" hidden>Akun lupa sandi atau tak dipakai lagi? Tekan <b>×</b> pada kartunya untuk membersihkannya dari layar ini. Akun tidak dihapus; masuk lagi dengan email &amp; password untuk memunculkannya kembali.</p>
                        <div id="lfg" hidden><input id="lpw" type="password" placeholder="Password akun Anda" autocomplete="current-password"><button id="lpg" class="pri">Verifikasi</button></div>
                        <div id="dots"></div>
                        <div id="pad"></div>
                        <div id="lx"></div><small id="lh">Sentuh layar untuk membangunkan</small>
                        <div id="lcf" hidden role="dialog" aria-modal="true" aria-labelledby="lct">
                            <div class="lcb"><b id="lct">Hapus dari layar PIN?</b>
                                <p><span id="lcn"></span> hanya disembunyikan dari layar ini. <u>Akun dan seluruh datanya tidak dihapus.</u> Untuk memunculkannya lagi: pilih <i>Pengguna baru</i>, buat PIN, lalu login dengan email/username &amp; password akun tersebut.</p>
                                <div class="lca"><button type="button" data-cf="no">Batal</button><button type="button" class="danger" data-cf="yes">Hapus dari layar</button></div>
                            </div>
                        </div>
                    </section>
                    <div id="dimv"></div>
                    <div id="toast"></div>
                </div>
            </div>
        </div>
    </div>
    <script src="assets/js/awakening.js?v=<?= filemtime(__DIR__ . '/assets/js/awakening.js') ?>"></script>
    <script src="assets/js/camera.js?v=<?= filemtime(__DIR__ . '/assets/js/camera.js') ?>"></script>
    <script src="assets/js/os.js?v=<?= filemtime(__DIR__ . '/assets/js/os.js') ?>"></script>
    <script src="assets/js/infiro-store.js?v=<?= filemtime(__DIR__ . '/assets/js/infiro-store.js') ?>"></script>
</body>

</html>