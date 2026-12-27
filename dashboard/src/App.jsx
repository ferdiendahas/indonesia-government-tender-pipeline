import { useEffect, useMemo, useState } from "react";
import { AngkaUtama, Batang, Bulanan, Kartu, Sebaran, TabelInstansi, Tren } from "./Grafik.jsx";
import { Pilihan } from "./Pilihan.jsx";
import { BULAN_PANJANG, JENIS, TINGKAT, angka, judulTren, judulUrutan, kalimat, persen, perubahan, ringkas, rupiah } from "./format.js";

const REPO = "https://github.com/ferdiendahas/indonesia-government-tender-pipeline";

const BAGIAN = [["home", "Home"], ["tren", "Tren"], ["perbandingan", "Perbandingan"], ["instansi", "Instansi"], ["tentang", "Tentang"]];

/** Contoh sederhana, biar orang yang belum pernah dengar HPS langsung paham. */
function CaraBaca() {
  return (
    <aside className="contoh" aria-label="Cara baca">
      <h2>Mepet itu seberapa dekat?</h2>
      <p>Setiap tender punya batas harga, namanya <b>HPS</b> (Harga Perkiraan Sendiri). Misalnya batasnya Rp1 miliar:</p>
      <ul>
        <li><span className="rel"><i style={{ width: "90%" }} /></span><span>Kontrak Rp900 juta <b>Hemat 10%</b></span></li>
        <li><span className="rel"><i className="sorot" style={{ width: "99.5%" }} /></span><span>Kontrak Rp995 juta <b>Mepet</b></span></li>
      </ul>
      <p>Selisih di bawah 1% dihitung mepet. Ini tanda untuk dicek, bukan bukti kecurangan.</p>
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
            {BAGIAN.map(([id, teks]) => <a key={id} href={`#${id}`} aria-current={id === "home" ? "page" : undefined}>{teks}</a>)}
          </nav>
        </div>
      </header>

      <main className="wadah">
        <div className="pembuka">
          <div aria-live="polite">
            <p className="sela">Tender pemerintah, {tahun}</p>
            <h1>{pesan} <span>{ekor}</span></h1>
            <p className="ket">Dihitung dari {angka(kini.dihitung)} tender{tingkat || jenis ? ` (${nama.toLowerCase()})` : ""}. Datanya dari LKPP, dikumpulkan Indonesia Corruption Watch.</p>
          </div>
          <CaraBaca />
        </div>

        <div className="filter" role="group" aria-label="Filter">
          <span className="kata">Lihat tahun</span>
          <Pilihan label="Tahun" nilai={tahun} onPilih={setTahun} opsi={semuaTahun.map((t, n) => ({ nilai: t, teks: String(t), ket: jumlah(deret[n]) })).reverse()} />
          <span className="kata">untuk</span>
          <Pilihan label="Instansi" nilai={tingkat} onPilih={setTingkat} opsi={[{ nilai: "", teks: "Semua instansi" }, ...hitung.tingkat.map((d) => ({ nilai: d.nama, teks: d.nama, ket: jumlah(d) }))]} />
          <span className="kata">dan</span>
          <Pilihan label="Jenis" nilai={jenis} onPilih={setJenis} opsi={[{ nilai: "", teks: "Semua jenis" }, ...hitung.jenis.map((d) => ({ nilai: d.nama, teks: d.nama, ket: jumlah(d) }))]} />
          {berfilter && <button type="button" className="ulang" onClick={() => { setTahun(null); setTingkat(""); setJenis(""); }}>Ulang dari awal</button>}
        </div>

        <div className="kisi-kpi">
          {kpi("Mepet HPS", (d) => d.mentok, persen, "Selisihnya di bawah 1%", true, true)}
          {kpi("Hemat dari HPS", (d) => d.hemat, persen, "Total HPS dikurangi total kontrak", true)}
          {kpi("Nilai kontrak", (d) => d.nilai, rupiah, `Total kontrak selama ${tahun}`)}
          {kpi("Jumlah tender", (d) => d.tender, angka, "Yang sudah ada pemenangnya")}
        </div>

        <div className="kisi">
          <Kartu className="k4" id="tren" judul={judulTren(deret.map((d) => d.mentok), i)} ket="Tender yang mepet HPS setiap tahun. Klik tahunnya untuk pindah.">
            <Tren tahun={semuaTahun} utama={deret.map((d) => d.mentok)} banding={hitung.banding} nama={nama} pilih={tahun} onPilih={setTahun} />
          </Kartu>
          <Kartu className="k2" judul={kini.dihitung ? `${persen(kini.sebaran[0] + kini.sebaran[1], 0)} selisihnya di bawah 5%` : "Belum ada datanya"} ket="Seberapa jauh harga kontrak dari HPS">
            <Sebaran data={kini.sebaran} jumlah={kini.jarak} />
          </Kartu>

          <Kartu className="k3" id="perbandingan" judul={judulUrutan(barisTingkat, tingkat)} ket="Tender yang mepet HPS di tiap instansi. Klik untuk lihat lebih dekat.">
            <Batang data={barisTingkat} pilih={tingkat} onPilih={setTingkat} />
          </Kartu>
          <Kartu className="k3" judul={judulUrutan(barisJenis, jenis)} ket="Tender yang mepet HPS di tiap jenis. Klik untuk lihat lebih dekat.">
            <Batang data={barisJenis} pilih={jenis} onPilih={setJenis} />
          </Kartu>

          <Kartu className="k4" judul={kini.tender ? `${BULAN_PANJANG[ramai]} paling sibuk` : "Belum ada datanya"} ket={`Jumlah tender per bulan.${tahun === akhir ? ` Data Desember ${akhir} tampaknya belum lengkap.` : ""}`}>
            <Bulanan kini={hitung.bulanKini} lalu={hitung.bulanLalu} tahun={tahun} />
          </Kartu>
          <Kartu className="k2" judul={`1% pemenang meraih ${persen(pusat.satu, 0)} nilai kontrak`} ket={`Sementara ${persen(pusat.sekali, 0)} pemenang hanya menang sekali.`}>
            <Batang data={data.pemusatan.slice(Math.max(0, Math.min(i - 2, semuaTahun.length - 5)), Math.max(5, Math.min(i + 3, semuaTahun.length))).map((d) => ({ nama: String(d.tahun), nilai: d.satu, sorot: d.tahun === tahun, ket: `${angka(d.pemenang)} pemenang` }))} />
            <p className="ket catatan">Bagian ini selalu memakai semua tender.</p>
          </Kartu>

          <Kartu className="k6" id="instansi" judul="Bagaimana dengan daerahmu?" ket={`${tingkat ? `Tingkat ${tingkat.toLowerCase()}` : "Semua instansi"} dengan minimal 100 tender selama ${akhir - 2}–${akhir}, semua jenis. Klik judul kolom untuk mengurutkan.`}>
            <TabelInstansi data={data.instansi} tingkat={tingkat} />
          </Kartu>
        </div>

        <section className="tentang" id="tentang" aria-label="Tentang">
          <h2>Baca ini sebelum menyimpulkan</h2>
          <ul>
            <li><b>Mepet bukan berarti curang.</b> Bisa jadi HPS-nya memang pas dengan harga pasar, bisa jadi penawarnya sedikit. Data ini tidak mencatat jumlah penawar.</li>
            <li><b>Datanya sampai {akhir}.</b> Tender tahun {akhir + 1} ke atas baru sedikit yang masuk ke sumbernya, jadi tidak dipakai.</li>
            <li><b>Hanya tender yang sudah ada pemenangnya.</b> Penunjukan langsung dan e-katalog kemungkinan besar tidak termasuk.</li>
            <li><b>HPS yang kosong atau janggal tidak ikut dihitung</b> dalam persentase. Nilai kontraknya tetap masuk total.</li>
            <li><b>Nama instansi banyak yang kosong di {semuaTahun[0]}–2016.</b> Tendernya masuk total, tetapi tidak muncul kalau kamu pilih satu instansi.</li>
          </ul>
          <p className="ket">
            Sumber: <a href="https://data.open-contracting.org/en/publication/101">Opentender, Indonesia Corruption Watch</a>, dari data LKPP, lewat OCP Data Registry.
            Data dan ringkasannya berlisensi <a href="https://opendatacommons.org/licenses/odbl/">ODbL</a>. Proyek pribadi, tidak berafiliasi dengan ICW atau LKPP. <a href={REPO}>Lihat kodenya di GitHub</a>.
          </p>
        </section>
      </main>
    </>
  );
}
