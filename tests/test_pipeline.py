"""Test tanpa internet dan tanpa database: datanya dibikin sendiri."""

import gzip
import io
import json
import tarfile
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import ambil_data
import muat_postgres
import pulihin_data

HALAMAN = """
<a href="/en/publication/101/download?name=full.jsonl.gz">All</a>
<a href="/en/publication/101/download?name=2023.jsonl.gz">2023</a>
<a href="/en/publication/101/download?name=2022.jsonl.gz">2022</a>
<a href="/en/publication/101/download?name=2022.csv.tar.gz">2022</a>
<a href="/en/publication/101/download?name=undated.jsonl.gz">?</a>
<span>Count of tenders:</span> <b>1,303,374</b> <span>Count of tenderers: 0</span> <span>Count of awards:</span> 1,086,425
"""


class Jawaban(io.BytesIO):
    def __init__(self, isi, versi):
        super().__init__(isi)
        self.headers = {"ETag": versi, "Last-Modified": "Mon, 03 Aug 2026 02:51:22 GMT"}


class TestAmbil(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)
        ganti = mock.patch.object(ambil_data, "FOLDER_MENTAH", self.folder)
        ganti.start()
        self.addCleanup(ganti.stop)

    def ambil(self, baris, versi, lama):
        isi = gzip.compress(b"{}\n" * baris)
        with mock.patch.object(ambil_data, "buka", side_effect=lambda *a: Jawaban(isi, versi)) as buka:
            return ambil_data.ambil("2023", lama)[1], buka.call_count

    def test_halaman_sumber(self):
        nama, jumlah = ambil_data.baca_halaman(HALAMAN)
        self.assertEqual(nama, ["2022", "2023", "undated"])   # tanpa "full", biar nggak dobel
        self.assertEqual(jumlah, {"tender": 1303374, "pemenang": 1086425})

    def test_halaman_yang_berubah_bikin_berhenti(self):
        with self.assertRaises(SystemExit):
            ambil_data.baca_halaman("<p>Halaman baru</p>")

    def test_file_yang_sama_nggak_diunduh_lagi(self):
        catatan, _ = self.ambil(10, "a", {})
        self.assertEqual(catatan["baris"], 10)
        sama, panggilan = self.ambil(10, "a", catatan)
        self.assertEqual((sama, panggilan), (catatan, 1))   # cuma nanya versinya

    def test_file_yang_tiba_tiba_susut_nggak_nimpa_yang_lama(self):
        catatan, _ = self.ambil(100, "a", {})
        with self.assertRaisesRegex(SystemExit, "nggak gw ganti"):
            self.ambil(5, "b", catatan)
        self.assertEqual(gzip.decompress((self.folder / "2023.jsonl.gz").read_bytes()).count(b"\n"), 100)


class TestMuat(unittest.TestCase):
    def baca(self, *tender):
        with tempfile.TemporaryDirectory() as f:
            berkas = Path(f) / "2023.jsonl.gz"
            with gzip.open(berkas, "wt") as g:
                g.writelines(json.dumps(t) + "\n" for t in tender)
            return [dict(zip(muat_postgres.KOLOM, b)) for b in muat_postgres.baca(berkas)]

    def test_json_bertingkat_jadi_satu_baris(self):
        [b] = self.baca({
            "ocid": "x-1", "buyer": {"id": "D1", "name": "Pemerintah Daerah Kota Contoh"},
            "tender": {"title": "Jalan\u0000 desa", "status": "complete", "minValue": {"amount": 240613489.36}},
            "awards": [{"value": {"amount": 200000000.0}, "suppliers": [{"name": "CV. Contoh"}]}],
            "parties": [{"roles": ["supplier"], "name": "CV. Contoh"},
                        {"roles": ["buyer"], "details": {"classifications": [{"description": "KOTA"}]}}],
        })
        self.assertEqual((b["berkas"], b["hps"], b["pemenang"], b["jenis_instansi"]), ("2023", "240613489.36", "CV. Contoh", "KOTA"))
        self.assertEqual(b["judul"], "Jalan desa")

    def test_rencana_tanpa_pemenang_nggak_bikin_error(self):
        [b] = self.baca({"ocid": "x-2", "tender": {"status": "planning"}, "planning": {"budget": {"amount": {"amount": 5.0}}}})
        self.assertEqual((b["tahap"], b["pagu"], b["pemenang"], b["hps"]), ("planning", "5.0", None, None))


class TestPulihin(unittest.TestCase):
    def test_cuma_ngisi_file_yang_hilang(self):
        with tempfile.TemporaryDirectory() as f, mock.patch.object(pulihin_data, "FOLDER_MENTAH", Path(f) / "mentah"):
            isi = io.BytesIO()
            with tarfile.open(fileobj=isi, mode="w:gz") as t:
                for nama in ("2022.jsonl.gz", "2023.jsonl.gz", "catatan.json", "../jahat.jsonl.gz"):
                    info = tarfile.TarInfo(nama)
                    info.size = 6
                    t.addfile(info, io.BytesIO(b"backup"))
            (Path(f) / "mentah").mkdir()
            (Path(f) / "mentah" / "2022.jsonl.gz").write_bytes(b"baru")
            self.assertEqual(pulihin_data.pulihin(isi.getvalue()), ["2023.jsonl.gz", "catatan.json"])
            self.assertEqual((Path(f) / "mentah" / "2022.jsonl.gz").read_bytes(), b"baru")
            self.assertFalse((Path(f) / "jahat.jsonl.gz").exists())


if __name__ == "__main__":
    unittest.main()
