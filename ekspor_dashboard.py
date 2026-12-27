"""Langkah 4: ubah tabel analisis jadi satu file JSON kecil buat dashboard.

Cara pakai:
    python ekspor_dashboard.py

Isinya cuma angka gabungan. Nama pemenang nggak ada yang ikut.
"""

import json
import os
from decimal import Decimal
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

NAMA_DB = os.environ.get("NAMA_DB", "tender_pemerintah")
TUJUAN = Path(__file__).parent / "dashboard" / "public" / "data" / "ringkasan.json"
MINIMAL_TENDER = 100   # instansi yang tendernya sedikit persennya gampang lompat

QUERY = {
    # Disimpan sebagai deretan angka tanpa nama kolom, biar filenya kecil. Urutannya dibaca lagi di format.js.
    "kubus": """
        SELECT tahun::int, bulan::int, tingkat, jenis, tender, round(nilai) AS nilai,
               round(hps_dihitung) AS hps, round(nilai_dihitung) AS nilai_dihitung,
               nyaris_mentok, jarak_1_5, jarak_5_10, jarak_10_20, jarak_20_lebih
        FROM analitik.kubus_bulanan ORDER BY 1, 2, 3, 4""",
    "instansi": f"""
        SELECT instansi AS nama, tingkat, tender, round(nilai) AS nilai,
               round(persen_nyaris_mentok, 1) AS mentok, round(persen_hemat, 1) AS hemat
        FROM analitik.instansi_terbaru WHERE tender_dihitung >= {MINIMAL_TENDER} ORDER BY instansi""",
    "pemusatan": """
        SELECT tahun::int, pemenang, round(persen_1_teratas, 1) AS satu, round(persen_menang_sekali, 1) AS sekali
        FROM analitik.pemusatan ORDER BY tahun""",
}


def ke_json(n):
    if isinstance(n, Decimal):
        return int(n) if n == n.to_integral_value() else float(n)
    raise TypeError(type(n))


def main():
    with psycopg.connect(f"dbname={NAMA_DB} host=localhost", row_factory=dict_row) as kon:
        hasil = {nama: kon.execute(query).fetchall() for nama, query in QUERY.items()}
    kosong = [nama for nama, isi in hasil.items() if not isi]
    if kosong:
        raise SystemExit(f"Tabel ini kosong: {', '.join(kosong)}")
    hasil["kubus"] = [list(b.values()) for b in hasil["kubus"]]
    TUJUAN.parent.mkdir(parents=True, exist_ok=True)
    TUJUAN.write_text(json.dumps(hasil, default=ke_json, separators=(",", ":"), ensure_ascii=False))
    print(f"Tersimpan: {TUJUAN.name}, {TUJUAN.stat().st_size / 1024:.0f} KB, {len(hasil['instansi'])} instansi")


if __name__ == "__main__":
    main()
