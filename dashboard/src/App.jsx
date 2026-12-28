import { useEffect, useMemo, useState } from "react";
import { AngkaUtama, Batang, Bulanan, Kartu, Sebaran, TabelInstansi, Tren } from "./Grafik.jsx";
import { Pilihan } from "./Pilihan.jsx";
import { BULAN_PANJANG, JENIS, TINGKAT, angka, judulTren, judulUrutan, kalimat, persen, perubahan, ringkas, rupiah } from "./format.js";

const REPO = "https://github.com/ferdiendahas/indonesia-government-tender-pipeline";

const BAGIAN = [["tren", "Tren"], ["perbandingan", "Perbandingan"], ["instansi", "Instansi"], ["tentang", "Tentang"]];

/** Contoh sederhana, biar orang yang belum pernah dengar HPS langsung paham. */
function CaraBaca() {
  return (
    <aside className="contoh" aria-label="Cara baca">
      <h2>Memahami selisih dari HPS</h2>
      <p><b>Harga Perkiraan Sendiri (HPS)</b> adalah batas tertinggi harga penawaran dalam tender. Contoh untuk HPS Rp1 miliar:</p>
      <ul>
        <li><span className="rel"><i style={{ width: "90%" }} /></span><span>Kontrak Rp900 juta <b>Selisih 10%</b></span></li>
        <li><span className="rel"><i className="sorot" style={{ width: "99.5%" }} /></span><span>Kontrak Rp995 juta <b>Selisih 0,5%</b></span></li>
      </ul>
      <p>Tender dikategorikan mendekati HPS apabila selisihnya kurang dari 1%. Kategori ini merupakan indikasi awal, bukan bukti kecurangan.</p>
    </aside>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [gagal, setGagal] = useState(false);
  const [tahunPilihan, setTahun] = useState(null);
  const [tingkat, setTingkat] = useState("");
  const [jenis, setJenis] = useState("");

  useEffect(() => {
    fetch("./data/ringkasan.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setGagal(true));
  }, []);

  const hitung = useMemo(() => {
    if (!data) return null;
    const { kubus } = data;
    const semuaTahun = [...new Set(kubus.map((b) => b[0]))];
    const tahun = tahunPilihan ?? semuaTahun.at(-1);
    const deret = semuaTahun.map((t) => ringkas(kubus, { tahun: t, tingkat, jenis }));
    const perBulan = (t) => Array.from({ length: 12 }, (_, i) => ringkas(kubus, { tahun: t, bulan: i + 1, tingkat, jenis }).tender);
    const i = semuaTahun.indexOf(tahun);
    return {
      semuaTahun, tahun, deret, i, kini: deret[i], lalu: deret[i - 1],
      banding: tingkat || jenis ? semuaTahun.map((t) => ringkas(kubus, { tahun: t }).mentok) : null,
      tingkat: TINGKAT.map((nama) => ({ nama, ...ringkas(kubus, { tahun, jenis, tingkat: nama }) })),
      jenis: JENIS.map((nama) => ({ nama, ...ringkas(kubus, { tahun, tingkat, jenis: nama }) })),
      bulanKini: perBulan(tahun), bulanLalu: i > 0 ? perBulan(tahun - 1) : null,
    };
  }, [data, tahunPilihan, tingkat, jenis]);

  if (gagal) return <main className="wadah pesan"><p>Data gagal dimuat. Silakan muat ulang halaman ini.</p></main>;
  if (!data) return <main className="wadah pesan"><p>Memuat data…</p></main>;

  const { semuaTahun, tahun, deret, i, kini, lalu } = hitung;
  const akhir = semuaTahun.at(-1);
  const nama = [tingkat, jenis].filter(Boolean).join(", ") || "Semua tender";
  const berfilter = tingkat || jenis || tahun !== akhir;
  const kpi = (judul, ambil, format, ket, poin, utama) => (
    <AngkaUtama judul={judul} nilai={format(ambil(kini))} ket={ket} ubah={perubahan(ambil(kini), lalu && ambil(lalu), poin)} lalu={tahun - 1} deret={deret.map(ambil)} pilih={i} utama={utama} />
  );
  // Yang disorot cuma satu: yang lagi dipilih, atau yang paling tinggi.
  const baris = (daftar, dipilih) => [...daftar].sort((a, b) => (b.mentok ?? -1) - (a.mentok ?? -1))
    .map((d, n) => ({ nama: d.nama, nilai: d.mentok, sorot: dipilih ? d.nama === dipilih : n === 0, ket: `${angka(d.tender)} tender, ${rupiah(d.nilai)}` }));
  const barisTingkat = baris(hitung.tingkat, tingkat), barisJenis = baris(hitung.jenis, jenis);
  const pusat = data.pemusatan.find((d) => d.tahun === tahun);
  const [pesan, ekor] = kalimat(kini, lalu, tahun);
  const ramai = hitung.bulanKini.indexOf(Math.max(...hitung.bulanKini));
  const jumlah = (d) => `${angka(d.tender)} tender`;

  return (
    <>
      <header className="atas" id="home">
        <div className="wadah">
          <a className="merek" href="#home"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M3 21v-7h4v7zm6 0V10h4v11zm6 0V5h4v16zM21 2h1.5v19H21z" fill="currentColor" /></svg>Pantau Tender</a>
          <nav aria-label="Menu utama">
            {BAGIAN.map(([id, teks]) => <a key={id} href={`#${id}`}>{teks}</a>)}
          </nav>
        </div>
      </header>

      <main className="wadah">
        <div className="pembuka">
          <div aria-live="polite">
            <p className="sela">Tender pemerintah, {tahun}</p>
            <h1>{pesan} <span>{ekor}</span></h1>
            <p className="ket">Berdasarkan {angka(kini.dihitung)} tender{tingkat || jenis ? ` (${nama.toLowerCase()})` : ""}. Sumber: LKPP, dihimpun oleh Indonesia Corruption Watch.</p>
          </div>
          <CaraBaca />
        </div>

        <div className="filter" role="group" aria-label="Filter">
          <span className="kata">Tahun</span>
          <Pilihan label="Tahun" nilai={tahun} onPilih={setTahun} opsi={semuaTahun.map((t, n) => ({ nilai: t, teks: String(t), ket: jumlah(deret[n]) })).reverse()} />
          <span className="kata">Instansi</span>
          <Pilihan label="Instansi" nilai={tingkat} onPilih={setTingkat} opsi={[{ nilai: "", teks: "Semua instansi" }, ...hitung.tingkat.map((d) => ({ nilai: d.nama, teks: d.nama, ket: jumlah(d) }))]} />
          <span className="kata">Jenis</span>
          <Pilihan label="Jenis" nilai={jenis} onPilih={setJenis} opsi={[{ nilai: "", teks: "Semua jenis" }, ...hitung.jenis.map((d) => ({ nilai: d.nama, teks: d.nama, ket: jumlah(d) }))]} />
          {berfilter && <button type="button" className="ulang" onClick={() => { setTahun(null); setTingkat(""); setJenis(""); }}>Atur ulang</button>}
        </div>

        <div className="kisi-kpi">
          {kpi("Mendekati HPS", (d) => d.mentok, persen, "Selisih kurang dari 1%", true, true)}
          {kpi("Efisiensi dari HPS", (d) => d.hemat, persen, "Selisih total HPS dan total kontrak", true)}
          {kpi("Nilai kontrak", (d) => d.nilai, rupiah, `Total sepanjang ${tahun}`)}
          {kpi("Jumlah tender", (d) => d.tender, angka, "Tender yang telah memiliki pemenang")}
        </div>

        <div className="kisi">
          <Kartu className="k4" id="tren" judul={judulTren(deret.map((d) => d.mentok), i)} ket="Persentase tender mendekati HPS per tahun. Pilih titik pada grafik untuk mengganti tahun.">
            <Tren tahun={semuaTahun} utama={deret.map((d) => d.mentok)} banding={hitung.banding} nama={nama} pilih={tahun} onPilih={setTahun} />
          </Kartu>
          <Kartu className="k2" judul={kini.dihitung ? `${persen(kini.sebaran[0] + kini.sebaran[1], 0)} tender berselisih kurang dari 5%` : "Data tidak tersedia"} ket="Sebaran selisih nilai kontrak dari HPS">
            <Sebaran data={kini.sebaran} jumlah={kini.jarak} />
          </Kartu>

          <Kartu className="k3" id="perbandingan" judul={judulUrutan(barisTingkat, tingkat)} ket="Persentase tender mendekati HPS menurut instansi. Pilih salah satu untuk menyaring data.">
            <Batang data={barisTingkat} pilih={tingkat} onPilih={setTingkat} />
          </Kartu>
          <Kartu className="k3" judul={judulUrutan(barisJenis, jenis)} ket="Persentase tender mendekati HPS menurut jenis pengadaan. Pilih salah satu untuk menyaring data.">
            <Batang data={barisJenis} pilih={jenis} onPilih={setJenis} />
          </Kartu>

          <Kartu className="k4" judul={kini.tender ? `Tender terbanyak pada ${BULAN_PANJANG[ramai]}` : "Data tidak tersedia"} ket={`Jumlah tender per bulan.${tahun === akhir ? ` Data Desember ${akhir} kemungkinan belum lengkap.` : ""}`}>
            <Bulanan kini={hitung.bulanKini} lalu={hitung.bulanLalu} tahun={tahun} />
          </Kartu>
          <Kartu className="k2" judul={`1% pemenang teratas memperoleh ${persen(pusat.satu, 0)} nilai kontrak`} ket={`Sebanyak ${persen(pusat.sekali, 0)} pemenang hanya memenangkan satu tender.`}>
            <Batang data={data.pemusatan.slice(Math.max(0, Math.min(i - 2, semuaTahun.length - 5)), Math.max(5, Math.min(i + 3, semuaTahun.length))).map((d) => ({ nama: String(d.tahun), nilai: d.satu, sorot: d.tahun === tahun, ket: `${angka(d.pemenang)} pemenang` }))} />
            <p className="ket catatan">Mencakup seluruh tender. Filter instansi dan jenis tidak berlaku.</p>
          </Kartu>

          <Kartu className="k6" id="instansi" judul="Data per instansi" ket={`${tingkat ? `Tingkat ${tingkat.toLowerCase()}` : "Semua instansi"} dengan minimal 100 tender pada ${akhir - 2}–${akhir}, mencakup semua jenis pengadaan. Pilih judul kolom untuk mengurutkan.`}>
            <TabelInstansi data={data.instansi} tingkat={tingkat} />
          </Kartu>
        </div>

        <section className="tentang" id="tentang" aria-label="Tentang">
          <h2>Catatan dan metodologi</h2>
          <ul>
            <li><b>Harga mendekati HPS bukan bukti kecurangan.</b> Penyebabnya dapat berupa HPS yang sesuai dengan harga pasar atau jumlah penawar yang terbatas. Data ini tidak mencatat jumlah penawar.</li>
            <li><b>Data mencakup periode {semuaTahun[0]}–{akhir}.</b> Data tender sejak {akhir + 1} masih sangat terbatas pada sumber sehingga tidak disertakan.</li>
            <li><b>Hanya mencakup tender yang telah memiliki pemenang.</b> Penunjukan langsung dan e-katalog kemungkinan besar tidak termasuk.</li>
            <li><b>Tender dengan HPS kosong atau tidak wajar tidak disertakan</b> dalam perhitungan persentase. Nilai kontraknya tetap dihitung dalam total.</li>
            <li><b>Banyak nama instansi pada {semuaTahun[0]}–2016 tidak tercatat.</b> Tender tersebut dihitung dalam total, tetapi tidak ditampilkan saat filter instansi digunakan.</li>
          </ul>
          <p className="ket">
            Sumber: <a href="https://data.open-contracting.org/en/publication/101">Opentender, Indonesia Corruption Watch</a>, berdasarkan data LKPP, melalui OCP Data Registry.
            Data dan ringkasannya dilisensikan di bawah <a href="https://opendatacommons.org/licenses/odbl/">ODbL</a>. Situs ini merupakan proyek pribadi dan tidak berafiliasi dengan ICW atau LKPP. <a href={REPO}>Kode sumber tersedia di GitHub</a>.
          </p>
        </section>
      </main>
    </>
  );
}
