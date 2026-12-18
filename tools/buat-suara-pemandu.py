#!/usr/bin/env python3
"""Membuat suara pemandu INFIRO memakai suara neural Indonesia "Gadis" (id-ID-GadisNeural).

Cukup dijalankan SEKALI di laptop yang terhubung internet:
    pip install edge-tts
    python tools/buat-suara-pemandu.py

Hasil: assets/audio/voice/pemandu/<id>.mp3 + manifest.json.
Setelah itu pemandu memutar MP3 ini di SEMUA perangkat (Chrome, HP, tablet),
tidak bergantung pada suara bawaan browser. Ubah kalimat di teks.json lalu jalankan ulang.
"""
import asyncio, json, pathlib, sys
try:
    import edge_tts
except ImportError:
    sys.exit("Pasang dulu: pip install edge-tts")

VOICE = "id-ID-GadisNeural"
DIR = pathlib.Path(__file__).resolve().parent.parent / "assets/audio/voice/pemandu"
teks = json.loads((DIR / "teks.json").read_text(encoding="utf-8"))

async def main():
    manifest = {}
    for k, t in teks.items():
        out = DIR / f"{k}.mp3"
        await edge_tts.Communicate(t, VOICE, rate="+0%", pitch="+0Hz").save(str(out))
        manifest[k] = t
        print("ok", out.name)
    (DIR / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("Selesai. Muat ulang halaman INFIRO (Ctrl+F5).")

asyncio.run(main())
