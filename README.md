# Pantau Tender Pemerintah

Pipeline data tender pemerintah Indonesia. Sebanyak 1,3 juta data JSON diunduh otomatis, diolah menjadi
star schema, dicocokkan dengan jumlah di sumbernya, lalu ditampilkan menurut tahun, instansi, dan jenis.

**[Buka dashboard](https://ferdiendahas.github.io/indonesia-government-tender-pipeline/)**, diperiksa ulang otomatis setiap bulan.

![Dashboard Pantau Tender Pemerintah](docs/dashboard.png)

## Temuan

Dari 1.081.590 tender senilai Rp2.715 triliun sepanjang 2014–2023:

- **30% tender pada 2023 dimenangkan dengan harga mendekati HPS.** Nilai kontraknya kurang dari 1% di bawah Harga Perkiraan Sendiri (HPS), yaitu batas tertinggi harga penawaran. Pada 2021 angkanya masih 22%.
- **Kenaikan paling tajam terjadi di lembaga negara**, dari 19% pada 2014 menjadi 56% pada 2023. Pemerintah provinsi paling rendah, 17,5%.
- **Perbedaan antardaerah sangat besar.** Sepanjang 2021–2023, ada kabupaten yang 95% tendernya mendekati HPS, ada pula yang 0%.
- **1% pemenang terbesar memperoleh 46% nilai tender** pada 2023. Pada 2014 porsinya 28%.

Harga yang mendekati HPS bukan bukti kecurangan. Penyebabnya dapat berupa HPS yang sesuai dengan harga pasar atau
jumlah penawar yang terbatas. Data ini tidak mencatat jumlah penawar, sehingga penyebabnya tidak dapat dibedakan.

## Alur data

```mermaid
flowchart LR
  A[OCP Data Registry<br>18 file JSON] -->|Python| B[(PostgreSQL<br>schema mentah)]
  B -->|dbt| C[(Star schema<br>schema analitik)]
  C -->|dbt test| D[JSON ringkasan]
  D --> E[Dashboard React]
```

Airflow menjalankan seluruh proses sebulan sekali. Jika ada pengujian yang gagal, proses berhenti dan dashboard
tetap memakai data terakhir yang benar.

## Tabel

| Tabel | Isi |
|---|---|
| `fakta_tender` | Satu baris per tender: tanggal, pagu, HPS, nilai kontrak, dan selisihnya dari HPS |
| `dim_instansi` | Kementerian, lembaga, dan pemerintah daerah penyelenggara tender |
| `dim_pemenang` | Pemenang tender. Nama yang mungkin merupakan nama orang disamarkan |
| `dim_jenis` | Konstruksi, barang, konsultan, dan jasa lainnya |
| `kubus_bulanan` | Jumlah tender, nilai, dan selisihnya dari HPS per bulan, instansi, dan jenis. Semua filter di dashboard dihitung dari tabel ini |
| `instansi_terbaru`, `pemusatan` | Ringkasan per instansi dan porsi pemenang terbesar |

## Keputusan desain

- **Jumlah data dicocokkan dengan sumber.** Situs sumber mencantumkan 1.303.374 tender dan 1.086.425 pemenang. Pengujian dbt memastikan jumlah di sini sama persis.
- **Hanya file yang berubah yang diproses.** Setiap file memiliki penanda versi (ETag). Jika penandanya sama, pengunduhan dan pemuatan dilewati.
- **File yang tiba-tiba menyusut ditolak.** Jika isi file baru kurang dari 90% file lama, proses berhenti dan file lama tetap dipakai.
- **HPS yang salah ketik ditandai, bukan dihapus.** Contohnya tender senilai Rp1,9 miliar yang HPS-nya tertulis Rp2,1 triliun. Ada 1.420 tender dengan HPS kosong atau tidak wajar. Nilainya tetap dihitung, tetapi tidak diikutkan dalam perhitungan selisih.
- **Nama pemenang diseragamkan.** "PT. Maju Jaya" dan "pt maju jaya" dianggap satu perusahaan, sehingga 128.418 nama menjadi 120.202.
- **Nama orang disamarkan.** Sebagian pemenang adalah perorangan. Semua nama tanpa tanda badan usaha ditulis "Disamarkan". Kodenya berupa nomor urut, karena hash nama mudah ditebak balik. Penyamaran berlaku di tabel hasil, sedangkan data mentah dan `kunci_pemenang` masih menyimpan nama aslinya.
- **Isi yang janggal tidak ditebak.** Pada 73.774 tender, jenisnya tertulis `kgr_nama`, kemungkinan nama kolom yang terbawa. Jenisnya dicatat sebagai tidak diketahui.

## Menjalankan di komputer sendiri

Membutuhkan Python 3.12, Node.js 22, dan PostgreSQL yang sedang berjalan. Ukuran unduhan sekitar 180 MB.

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
./perbarui.sh
cd dashboard && npm install && npm run dev
```

Pengujian: `python -m unittest discover tests`, `dbt build` di folder `dbt`, dan `npm test` di folder `dashboard`.

## Cadangan data

- **GitHub Releases** (cadangan utama): setiap kali data berubah dan semua pengujian lolos, seluruh file mentah disimpan sebagai satu arsip. Arsip lama tidak dihapus.
- **Komputer lokal**: folder `data/mentah` dan PostgreSQL.
- **BigQuery**: salinan untuk keperluan query, bukan cadangan.

Memulihkan data yang hilang:

```bash
python pulihin_data.py      # hanya mengisi file yang hilang
python muat_postgres.py
cd dbt && dbt build
```

## Salinan di BigQuery (opsional)

Model dan pengujian dbt sama persis, hanya target-nya yang berbeda.

```bash
pip install -r requirements-bigquery.txt
gcloud auth application-default login
export GCP_PROJECT=id-project-anda
python muat_bigquery.py
cd dbt && dbt build --target bigquery
```

Di BigQuery versi gratis (sandbox), tabel terhapus setelah 60 hari. Jalankan ulang dua perintah terakhir sebelum batas itu.

## Batasan

- **Data berakhir pada 2023.** Tender 2024 dan seterusnya baru sekitar 2.600 yang tersedia di sumber, dan data Desember 2023 tampaknya belum lengkap. Jadwal bulanan akan mengambil data baru jika sumbernya bertambah.
- Sumber tidak menyebutkan bahwa kolom `minValue` adalah HPS. Kesimpulan ini berasal dari datanya: 99,9% nilai kontrak berada di bawah atau sama dengan angka itu, dan 93% angkanya tidak melebihi pagu dalam rencana.
- Hanya mencakup tender yang sudah memiliki pemenang. Penunjukan langsung dan e-katalog kemungkinan besar tidak termasuk.
- Nama instansi kosong pada sekitar 20% tender, sebagian besar dari 2014–2016.
- Satu perusahaan dapat terhitung beberapa kali jika penulisan namanya jauh berbeda, misalnya kantor pusat dan cabangnya.

## Sumber data dan lisensi

[Opentender, Indonesia Corruption Watch](https://data.open-contracting.org/en/publication/101), dari data LKPP, melalui
OCP Data Registry. Data, termasuk ringkasan dan cadangan di repositori ini, berlisensi
[Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/).
Proyek pribadi, tidak berafiliasi dengan ICW, OCP, atau LKPP. Dikerjakan dengan bantuan AI (Claude).
