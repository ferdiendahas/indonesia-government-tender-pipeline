import test from "node:test";
import assert from "node:assert/strict";
import { judulTren, judulUrutan, kalimat, perubahan, ringkas, rupiah, sumbu, susunTabel } from "../src/format.js";

// tahun, bulan, tingkat, jenis, tender, nilai, hps, nilai dihitung, lima kelompok jarak
const KUBUS = [
  [2022, 1, "Kota", "Barang", 10, 900, 1000, 900, 2, 2, 2, 2, 2],
  [2023, 1, "Kota", "Barang", 4, 80, 100, 80, 3, 1, 0, 0, 0],
  [2023, 2, "Provinsi", "Konstruksi", 7, 960, 900, 855, 1, 2, 1, 1, 1],   // satu tender HPS-nya nggak wajar
];

test("format rupiah", () => {
  assert.equal(rupiah(2715000000000000), "Rp2.715 triliun");
  assert.equal(rupiah(269800000000000), "Rp269,8 triliun");
  assert.equal(rupiah(440000000000), "Rp440,0 miliar");
});

test("persen dihitung dari jumlah, bukan rata-rata persen", () => {
  const d = ringkas(KUBUS, { tahun: 2023 });
  assert.equal(d.tender, 11);
  assert.equal(d.dihitung, 10);
  assert.equal(d.mentok, 40);
  assert.equal(d.hemat.toFixed(2), "6.50");
});

test("filter bisa digabung, dan yang kosong berarti semua", () => {
  assert.equal(ringkas(KUBUS, { tahun: 2023, tingkat: "Kota", jenis: "" }).tender, 4);
  assert.equal(ringkas(KUBUS, { tahun: 2023, tingkat: "Kota", jenis: "Konstruksi" }).mentok, null);
  assert.equal(ringkas(KUBUS).tender, 21);
});

test("perubahan dan kalimat pembuka ngikutin arah datanya", () => {
  assert.deepEqual(perubahan(110, 100), { arah: "naik", teks: "10,0%" });
  assert.deepEqual(perubahan(20, 25.5, true), { arah: "turun", teks: "5,5 poin" });
  assert.equal(perubahan(5, undefined), null);
  assert.deepEqual(kalimat({ mentok: 30.2 }, { mentok: 25.9 }, 2023), ["30% tender dimenangkan dengan harga mendekati HPS.", "Naik 4,3 poin persentase dari 2022."]);
  assert.deepEqual(kalimat({ mentok: 30.2 }, undefined, 2014), ["30% tender dimenangkan dengan harga mendekati HPS.", ""]);
});

test("judul grafik sesuai datanya", () => {
  assert.equal(judulTren([10, 30, 20], 1), "Tertinggi dalam 3 tahun");
  assert.equal(judulTren([10, 30, 20], 0), "Terendah dalam 3 tahun");
  assert.equal(judulTren([10, 30, 20], 2), "Peringkat ke-2 dari 3 tahun");
  assert.equal(judulTren([null, 30], 0), "Data tahun ini tidak tersedia");
  const data = [{ nama: "Barang", nilai: 50 }, { nama: "Konstruksi", nilai: 20 }, { nama: "Konsultan", nilai: null }];
  assert.equal(judulUrutan(data, ""), "Barang mencatat persentase tertinggi");
  assert.equal(judulUrutan(data, "Konstruksi"), "Konstruksi di peringkat ke-2 dari 3");
  assert.equal(judulUrutan(data, "Konsultan"), "Data konsultan tidak tersedia");
});

test("sumbu mulai dari nol dan nutup nilai terbesar", () => {
  assert.equal(sumbu(30.2)[0], 0);
  assert.ok(sumbu(30.2).at(-1) >= 30.2);
  assert.deepEqual(sumbu(0), [0, 1]);
});

test("tabel bisa dicari, disaring, dan diurutin", () => {
  const data = [{ nama: "Kota B", tingkat: "Kota", nilai: 1 }, { nama: "Kabupaten A", tingkat: "Kabupaten", nilai: 3 }, { nama: "Kota C", tingkat: "Kota", nilai: 2 }];
  assert.deepEqual(susunTabel(data, {}).map((d) => d.nama), ["Kabupaten A", "Kota C", "Kota B"]);
  assert.deepEqual(susunTabel(data, { tingkat: "Kota", kolom: "nama", naik: true }).map((d) => d.nama), ["Kota B", "Kota C"]);
  assert.deepEqual(susunTabel(data, { cari: " kabu " }).map((d) => d.nama), ["Kabupaten A"]);
});
