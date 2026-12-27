"""Opsional: salin data mentah ke BigQuery, dataset "tender_mentah".

Cara pakai:
    gcloud auth application-default login      # sekali aja
    export GCP_PROJECT=id-project-lu
    python muat_bigquery.py
    cd dbt && dbt build --target bigquery

Model dbt-nya sama persis dengan yang di PostgreSQL. Di BigQuery gratisan (sandbox),
tabel kehapus sendiri setelah 60 hari. Jalanin ulang dua perintah terakhir sebelum itu.
"""

import csv
import gzip
import io
import os
import tempfile
from datetime import datetime, timedelta, timezone

from google.cloud import bigquery

from muat_postgres import FOLDER_MENTAH, KOLOM, baca, daftar_file

LOKASI = os.environ.get("BQ_LOKASI", "asia-southeast2")   # Jakarta
DATASET = "tender_mentah"


def muat(klien, nama, kolom, baris):
    """Semua file jadi satu CSV dulu, supaya tabelnya keganti sekaligus dalam satu proses."""
    n = 0
    aturan = bigquery.LoadJobConfig(
        schema=[bigquery.SchemaField(k, tipe) for k, tipe in kolom.items()],
        source_format="CSV",
        allow_quoted_newlines=True,   # ada judul tender yang isinya dua baris
        null_marker=r"\N",
        write_disposition="WRITE_TRUNCATE",
    )
    with tempfile.TemporaryFile() as sementara:
        with gzip.open(sementara, "wb", compresslevel=3) as kompres, io.TextIOWrapper(kompres, "utf-8", newline="") as teks:
            w = csv.writer(teks)
            for b in baris:
                w.writerow([r"\N" if v is None else v for v in b])
                n += 1
        sementara.seek(0)
        kerja = klien.load_table_from_file(sementara, f"{klien.project}.{DATASET}.{nama}", job_config=aturan)
        kerja.result()
    if kerja.output_rows != n:
        raise SystemExit(f"{nama}: dikirim {n:,} baris, tapi yang masuk {kerja.output_rows:,}")
    # Ngisi ulang tabel nggak otomatis mundurin tanggal hapusnya, jadi diatur sendiri.
    tabel = klien.get_table(f"{klien.project}.{DATASET}.{nama}")
    if tabel.expires:
        tabel.expires = datetime.now(timezone.utc) + timedelta(days=59)   # batas sandbox 60 hari
        klien.update_table(tabel, ["expires"])
    print(f"BigQuery {DATASET}.{nama}: {n:,} baris" + (f", aman sampai {tabel.expires:%d-%m-%Y}" if tabel.expires else ""))


def main():
    proyek = os.environ.get("GCP_PROJECT") or exit("Isi dulu GCP_PROJECT dengan id project Google Cloud lu")
    catatan = daftar_file()
    klien = bigquery.Client(project=proyek, location=LOKASI)
    klien.create_dataset(DATASET, exists_ok=True)
    semua = (b for nama in sorted(catatan["file"]) for b in baca(FOLDER_MENTAH / f"{nama}.jsonl.gz"))
    muat(klien, "tender", dict.fromkeys(KOLOM, "STRING"), semua)
    muat(klien, "jumlah_sumber", {"jenis": "STRING", "jumlah": "INT64"}, catatan["jumlah"].items())


if __name__ == "__main__":
    main()
