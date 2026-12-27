"""Langkah 1: ambil data tender pemerintah dari OCP Data Registry.

Cara pakai:
    python ambil_data.py

Datanya dikumpulin Indonesia Corruption Watch (Opentender) dari LKPP, lalu disimpan Open Contracting
Partnership sebagai satu file per tahun. Tiap baris isinya satu tender dalam format JSON (standar OCDS).
File yang nggak berubah sejak terakhir diambil dilewatin.
"""

import gzip
import html
import json
import os
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HALAMAN = "https://data.open-contracting.org/en/publication/101"
FOLDER_MENTAH = Path(os.environ.get("FOLDER_MENTAH", Path(__file__).parent / "data" / "mentah"))
CATATAN = "catatan.json"
BATAS_SUSUT = 0.9   # file baru yang jauh lebih kecil dari yang lama dicurigai rusak


def buka(alamat, cara="GET"):
    permintaan = urllib.request.Request(alamat, method=cara, headers={"User-Agent": "Mozilla/5.0 (proyek belajar)"})
    for percobaan in range(1, 4):
        try:
            return urllib.request.urlopen(permintaan, timeout=120)
        except OSError as e:
            print(f"  percobaan {percobaan} gagal: {e}")
            time.sleep(5 * percobaan)
    sys.exit(f"Nggak bisa dihubungi: {alamat}")


def baca_halaman(isi):
    """Daftar file per tahun, plus jumlah tender dan pemenang yang ditulis di situsnya."""
    # "full" dilewatin, isinya cuma gabungan semua tahun.
    nama = sorted(set(re.findall(r"download\?name=(\d{4}|undated)\.jsonl\.gz", isi)))
    teks = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", isi)))
    jumlah = {}
    for kunci, label in (("tender", "tenders"), ("pemenang", "awards")):
        cocok = re.search(rf"Count of {label}: ([\d,]+)", teks)
        if not nama or not cocok:
            sys.exit("Isi halaman sumbernya berubah, script ini perlu disesuaikan")
        jumlah[kunci] = int(cocok[1].replace(",", ""))
    return nama, jumlah


def ambil(nama, lama):
    alamat = f"{HALAMAN}/download?name={nama}.jsonl.gz"
    tujuan = FOLDER_MENTAH / f"{nama}.jsonl.gz"
    with buka(alamat, "HEAD") as r:
        versi = r.headers.get("ETag")
    if versi and versi == lama.get("versi") and tujuan.exists():
        return nama, lama
    # Tulis ke .sementara dulu, jadi proses yang mati di tengah nggak ngerusak file yang lama.
    sementara = tujuan.with_suffix(".sementara")
    baris = 0
    with buka(alamat) as r:
        versi, tanggal = r.headers.get("ETag"), r.headers.get("Last-Modified")
        with open(sementara, "wb") as f:
            while potong := r.read(1 << 20):
                f.write(potong)
    with gzip.open(sementara, "rb") as f:   # sekalian ngecek filenya utuh
        baris = sum(1 for _ in f)
    if baris < BATAS_SUSUT * lama.get("baris", 0):
        sys.exit(f"{nama}: cuma {baris:,} baris, sebelumnya {lama['baris']:,}. File lama nggak gw ganti.")
    sementara.rename(tujuan)
    print(f"{nama}: {baris:,} tender, {tujuan.stat().st_size / 1e6:.1f} MB")
    return nama, {"versi": versi, "tanggal": tanggal, "baris": baris}


def main():
    FOLDER_MENTAH.mkdir(parents=True, exist_ok=True)
    berkas = FOLDER_MENTAH / CATATAN
    lama = json.loads(berkas.read_text()) if berkas.exists() else {"file": {}}
    with buka(HALAMAN) as r:
        nama, jumlah = baca_halaman(r.read().decode())
    # Tiga barengan aja, biar nggak ngebebanin servernya.
    with ThreadPoolExecutor(3) as kolam:
        baru = dict(kolam.map(lambda n: ambil(n, lama["file"].get(n, {})), nama))
    berubah = [n for n in baru if baru[n] != lama["file"].get(n)]
    # Kalau suatu saat ada tahun yang dibuang dari situsnya, file yang udah kita punya tetap dipakai.
    berkas.write_text(json.dumps({"jumlah": jumlah, "file": {**lama["file"], **baru}}, indent=1))
    print(f"{len(nama)} file di sumber, {len(berubah)} baru atau berubah")


if __name__ == "__main__":
    main()
