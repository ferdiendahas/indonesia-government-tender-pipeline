export const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const TINGKAT = ["Kementerian", "Lembaga", "Provinsi", "Kabupaten", "Kota"];
export const JENIS = ["Konstruksi", "Barang", "Konsultan", "Jasa lainnya"];
export const JARAK = ["Kurang dari 1%", "1% sampai 5%", "5% sampai 10%", "10% sampai 20%", "20% atau lebih"];

export const angka = (n, desimal = 0) =>
  n == null ? "–" : n.toLocaleString("id-ID", { minimumFractionDigits: desimal, maximumFractionDigits: desimal });

export const persen = (n, desimal = 1) => (n == null ? "–" : angka(n, desimal) + "%");

/** 269800000000000 -> "Rp269,8 triliun" */
export function rupiah(n) {
  const [nilai, satuan] = n >= 1e12 ? [n / 1e12, "triliun"] : n >= 1e9 ? [n / 1e9, "miliar"] : [n / 1e6, "juta"];
  return `Rp${angka(nilai, nilai >= 1000 ? 0 : 1)} ${satuan}`;
}

const kosong = () => ({ tender: 0, nilai: 0, hps: 0, nilaiDihitung: 0, jarak: [0, 0, 0, 0, 0] });

/** Tambahin satu baris kubus ke jumlahnya. Urutan kolomnya sama dengan di ekspor_dashboard.py. */
function tambah(t, [, , , , tender, nilai, hps, nilaiDihitung, ...jarak]) {
  t.tender += tender;
  t.nilai += nilai;
  t.hps += hps;
  t.nilaiDihitung += nilaiDihitung;
  jarak.forEach((n, i) => { t.jarak[i] += n; });
  return t;
}

/** Persen baru dihitung setelah semuanya dijumlah. Rata-rata dari persen hasilnya bakal salah. */
function lengkapi(t) {
  const dihitung = t.jarak.reduce((a, b) => a + b, 0);
  return {
    ...t,
    dihitung,
    mentok: dihitung ? (100 * t.jarak[0]) / dihitung : null,
    hemat: t.hps ? 100 * (1 - t.nilaiDihitung / t.hps) : null,
    sebaran: t.jarak.map((n) => (dihitung ? (100 * n) / dihitung : 0)),
  };
}

const KOLOM = { tahun: 0, bulan: 1, tingkat: 2, jenis: 3 };

/** ringkas(kubus, { tahun: 2023, tingkat: "Kota" }). Filter yang kosong berarti semuanya. */
export function ringkas(kubus, filter = {}) {
  const syarat = Object.entries(filter).filter(([, v]) => v != null && v !== "");
  return lengkapi(kubus.filter((b) => syarat.every(([k, v]) => b[KOLOM[k]] === v)).reduce(tambah, kosong()));
}

/** Perubahan dibanding tahun sebelumnya. Persen dibandingin dalam poin, sisanya dalam persen. */
export function perubahan(kini, lalu, poin = false) {
  if (kini == null || !lalu) return null;
  const d = poin ? kini - lalu : 100 * (kini / lalu - 1);
  const teks = `${angka(Math.abs(d), 1)}${poin ? " poin" : "%"}`;
  return Math.abs(d) < 0.05 ? { arah: "tetap", teks: "Tetap" } : { arah: d > 0 ? "naik" : "turun", teks };
}

/** Kalimat pembuka: [pesan utama, kelanjutannya]. Ikut berubah sesuai filter dan datanya. */
export function kalimat(kini, lalu, tahun) {
  if (kini.mentok == null) return ["Tidak ada tender yang sesuai.", "Silakan ubah filter."];
  const p = perubahan(kini.mentok, lalu?.mentok, true);
  const ekor = !p ? "" : p.arah === "tetap" ? `Tidak berubah dari ${tahun - 1}.` : `${p.arah === "naik" ? "Naik" : "Turun"} ${p.teks} persentase dari ${tahun - 1}.`;
  return [`${persen(kini.mentok, 0)} tender dimenangkan dengan harga mendekati HPS.`, ekor];
}

/** Judul grafik tahunan, sesuai posisi tahun yang dipilih. */
export function judulTren(deret, i) {
  const ada = deret.filter((v) => v != null);
  if (deret[i] == null) return "Data tahun ini tidak tersedia";
  if (deret[i] === Math.max(...ada)) return `Tertinggi dalam ${ada.length} tahun`;
  if (deret[i] === Math.min(...ada)) return `Terendah dalam ${ada.length} tahun`;
  return `Peringkat ke-${ada.filter((v) => v > deret[i]).length + 1} dari ${ada.length} tahun`;
}

/** Judul grafik batang. Datanya harus udah urut dari yang tertinggi. */
export function judulUrutan(data, dipilih) {
  if (data[0]?.nilai == null) return "Data tidak tersedia";
  if (!dipilih || data[0].nama === dipilih) return `${data[0].nama} mencatat persentase tertinggi`;
  const i = data.findIndex((d) => d.nama === dipilih);
  return data[i].nilai == null ? `Data ${dipilih.toLowerCase()} tidak tersedia` : `${dipilih} di peringkat ke-${i + 1} dari ${data.length}`;
}

/** Angka sumbu yang bulat, dari 0 sampai nutup nilai terbesar. */
export function sumbu(maks, target = 4) {
  if (!maks) return [0, 1];
  const kasar = maks / target;
  const pangkat = 10 ** Math.floor(Math.log10(kasar));
  const langkah = [1, 2, 5, 10].map((x) => x * pangkat).find((x) => x >= kasar);
  return Array.from({ length: Math.ceil(maks / langkah) + 1 }, (_, i) => i * langkah);
}

/** Saring dan urutin tabel instansi. */
export function susunTabel(data, { cari = "", tingkat = "", kolom = "nilai", naik = false }) {
  const q = cari.trim().toLowerCase();
  return data
    .filter((d) => (!tingkat || d.tingkat === tingkat) && (!q || d.nama.toLowerCase().includes(q)))
    .sort((a, b) => (naik ? 1 : -1) * (typeof a[kolom] === "string" ? a[kolom].localeCompare(b[kolom], "id") : a[kolom] - b[kolom]) || a.nama.localeCompare(b.nama, "id"));
}
