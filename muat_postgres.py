"""Langkah 2: buka JSON-nya, lalu masukin ke PostgreSQL, schema "mentah".

Cara pakai:
    python muat_postgres.py          # cuma file yang baru atau berubah
    python muat_postgres.py --semua  # ulang semuanya

Semua kolom disimpan sebagai TEXT dulu. Ubah tipe dan bersih-bersih urusan dbt.
"""

import gzip
import json
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import psycopg
from psycopg import sql

FOLDER_MENTAH = Path(os.environ.get("FOLDER_MENTAH", Path(__file__).parent / "data" / "mentah"))
NAMA_DB = os.environ.get("NAMA_DB", "tender_pemerintah")
KOLOM = [
    "berkas", "ocid", "tahap", "judul", "jenis", "lpse_id", "lpse", "instansi_id", "instansi", "jenis_instansi",
    "satker", "tanggal_tayang", "tanggal_menang", "hps", "nilai_kontrak", "pemenang", "lokasi", "ocid_rencana",
    "pagu", "tahun_anggaran",
]


def isi(data, *jalur):
    """isi(d, "tender", "items", 0, "id"): turun satu-satu, dan None kalau jalurnya putus di tengah."""
    for j in jalur:
        try:
            data = data[j]
        except (KeyError, IndexError, TypeError):
            return None
    return data


def ratain(berkas, d):
    """Satu tender (JSON bertingkat) jadi satu baris, urutannya sama dengan KOLOM."""
    pembeli = next((p for p in d.get("parties", []) if "buyer" in p.get("roles", [])), {})
    baris = (
        berkas,
        d["ocid"],
        isi(d, "tender", "status"),          # planning = baru rencana, complete = udah ada pemenang
        isi(d, "tender", "title"),
        isi(d, "tender", "items", 0, "classification", "description"),
        isi(d, "tender", "procuringEntity", "id"),
        isi(d, "tender", "procuringEntity", "name"),
        isi(d, "buyer", "id"),
        isi(d, "buyer", "name"),
        isi(pembeli, "details", "classifications", 0, "description"),
        isi(pembeli, "additionalIdentifiers", 0, "legalName"),
        isi(d, "tender", "datePublished"),
        isi(d, "awards", 0, "date"),
        isi(d, "tender", "minValue", "amount"),
        isi(d, "awards", 0, "value", "amount"),
        isi(d, "awards", 0, "suppliers", 0, "name"),
        isi(d, "awards", 0, "items", 0, "deliveryLocation", "description"),
        isi(d, "relatedProcesses", 0, "identifier"),
        isi(d, "planning", "budget", "amount", "amount"),
        isi(d, "planning", "budget", "budgetBreakdown", 0, "classifications", "Year"),
    )
    # PostgreSQL nolak karakter NUL di dalam teks.
    return tuple(None if v is None else str(v).replace("\x00", "") for v in baris)


def baca(berkas):
    # parse_float=str: angkanya tetap persis seperti di sumber, nggak kena pembulatan.
    with gzip.open(berkas, "rt", encoding="utf-8") as f:
        for baris in f:
            yield ratain(berkas.name.split(".")[0], json.loads(baris, parse_float=str))


def daftar_file():
    """{nama: catatan} dari ambil_data.py, sekalian mastiin filenya ada semua."""
    catatan = FOLDER_MENTAH / "catatan.json"
    if not catatan.exists():
        raise SystemExit("Datanya belum ada. Jalanin ambil_data.py dulu.")
    semua = json.loads(catatan.read_text())
    hilang = [n for n in semua["file"] if not (FOLDER_MENTAH / f"{n}.jsonl.gz").exists()]
    if hilang:
        raise SystemExit(f"File ini hilang: {', '.join(hilang)}. Jalanin ambil_data.py lagi.")
    return semua


def siapin_database():
    with psycopg.connect("dbname=postgres host=localhost", autocommit=True) as kon:
        if not kon.execute("SELECT 1 FROM pg_database WHERE datname = %s", [NAMA_DB]).fetchone():
            kon.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(NAMA_DB)))
            print(f"Database {NAMA_DB} dibikin")
    kolom = sql.SQL(", ").join(sql.SQL("{} text").format(sql.Identifier(k)) for k in KOLOM)
    with psycopg.connect(f"dbname={NAMA_DB} host=localhost") as kon:
        kon.execute("CREATE SCHEMA IF NOT EXISTS mentah")
        kon.execute(sql.SQL("CREATE TABLE IF NOT EXISTS mentah.tender ({})").format(kolom))
        kon.execute("CREATE INDEX IF NOT EXISTS tender_berkas ON mentah.tender (berkas)")
        kon.execute("CREATE TABLE IF NOT EXISTS mentah.berkas (nama text PRIMARY KEY, versi text, baris bigint)")
        kon.execute("CREATE TABLE IF NOT EXISTS mentah.jumlah_sumber (jenis text PRIMARY KEY, jumlah bigint)")
        return dict(kon.execute("SELECT nama, versi FROM mentah.berkas").fetchall())


def muat(nama, catatan):
    """Satu file = satu transaksi. Isi lamanya dihapus dulu, jadi aman diulang dan nggak bakal dobel."""
    with psycopg.connect(f"dbname={NAMA_DB} host=localhost") as kon:
        kon.execute("DELETE FROM mentah.tender WHERE berkas = %s", [nama])
        n = 0
        with kon.cursor().copy("COPY mentah.tender FROM STDIN") as salin:
            for baris in baca(FOLDER_MENTAH / f"{nama}.jsonl.gz"):
                salin.write_row(baris)
                n += 1
        if n != catatan["baris"]:
            raise SystemExit(f"{nama}: harusnya {catatan['baris']:,} baris, yang kebaca {n:,}")
        kon.execute(
            "INSERT INTO mentah.berkas VALUES (%s, %s, %s) "
            "ON CONFLICT (nama) DO UPDATE SET versi = excluded.versi, baris = excluded.baris",
            [nama, catatan["versi"], n])
    return f"{nama}: {n:,} baris"


def main():
    catatan = daftar_file()
    sudah = siapin_database()
    perlu = [n for n, c in catatan["file"].items() if "--semua" in sys.argv or sudah.get(n) != c["versi"]]
    # Yang paling besar duluan, biar semua prosesnya selesai kira-kira barengan.
    perlu.sort(key=lambda n: -catatan["file"][n]["baris"])
    with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as kolam:
        for pesan in kolam.map(muat, perlu, [catatan["file"][n] for n in perlu]):
            print(pesan)
    with psycopg.connect(f"dbname={NAMA_DB} host=localhost") as kon:
        for jenis, jumlah in catatan["jumlah"].items():
            kon.execute("INSERT INTO mentah.jumlah_sumber VALUES (%s, %s) "
                        "ON CONFLICT (jenis) DO UPDATE SET jumlah = excluded.jumlah", [jenis, jumlah])
        kon.execute("ANALYZE mentah.tender")
    print(f"{len(perlu)} file dimuat, {len(catatan['file']) - len(perlu)} dilewatin karena nggak berubah")


if __name__ == "__main__":
    main()
