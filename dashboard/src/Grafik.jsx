import { useEffect, useRef, useState } from "react";
import { BULAN, JARAK, angka, persen, rupiah, sumbu, susunTabel } from "./format.js";

/** Lebar wadah dalam piksel, biar teks grafik nggak ikut mengecil di HP. */
function useLebar() {
  const ref = useRef(null);
  const [lebar, setLebar] = useState(560);
  useEffect(() => {
    const pengamat = new ResizeObserver(([e]) => setLebar(e.contentRect.width));
    pengamat.observe(ref.current);
    return () => pengamat.disconnect();
  }, []);
  return [ref, lebar];
}

export function Kartu({ id, judul, ket, kanan, className = "", children }) {
  return (
    <section className={`kartu ${className}`} id={id} aria-label={judul}>
      <div className="kepala-kartu"><div><h2>{judul}</h2>{ket && <p>{ket}</p>}</div>{kanan}</div>
      {children}
    </section>
  );
}

export function AngkaUtama({ judul, nilai, ket, ubah, lalu, deret, pilih, utama }) {
  const maks = Math.max(...deret.map((d) => d ?? 0)) || 1;
  const panah = { naik: "↑", turun: "↓", tetap: "" };
  return (
    <div className={utama ? "kpi utama-kpi" : "kpi"}>
      <h2>{judul}</h2>
      <strong>{nilai}</strong>
      <p className="ubah">{ubah ? <><b>{panah[ubah.arah]} {ubah.teks}</b> dari {lalu}</> : "Tahun pertama dalam data"}</p>
      <div className="mini" aria-hidden="true">{deret.map((d, i) => <i key={i} className={i === pilih ? "pilih" : ""} style={{ height: `${Math.max(4, (100 * (d ?? 0)) / maks)}%` }} />)}</div>
      <p className="ket">{ket}</p>
    </div>
  );
}

/** Garis per tahun. Klik satu tahun buat ganti filter tahunnya. */
export function Tren({ tahun, utama, banding, nama, pilih, onPilih }) {
  const [ref, lebar] = useLebar();
  const [aktif, setAktif] = useState(null);
  const tinggi = 280, kiri = 40, kanan = 16, atas = 30, bawah = 30;
  const akhir = tahun.length - 1;
  const garis = sumbu(Math.max(...[...utama, ...(banding ?? [])].map((v) => v ?? 0)));
  const x = (i) => kiri + 10 + (i / akhir) * (lebar - kiri - kanan - 10);
  const y = (v) => tinggi - bawah - (v / garis.at(-1)) * (tinggi - atas - bawah);
  const jalur = (d) => d.map((v, i) => (v == null ? "" : `${i && d[i - 1] != null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join("");
  const cari = (e) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    return Math.max(0, Math.min(akhir, Math.round(((px - x(0)) / (x(akhir) - x(0))) * akhir)));
  };
  const tombol = (e) => {
    const arah = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!arah) return;
    e.preventDefault();
    onPilih(tahun[Math.max(0, Math.min(akhir, tahun.indexOf(pilih) + arah))]);
  };
  const p = aktif ?? tahun.indexOf(pilih);
  return (
    <div ref={ref} className="tren">
      <p className="legenda" aria-live="polite">
        <span><i className="garis-utama" />{nama} <b>{persen(utama[p])}</b></span>
        {banding && <span><i className="garis-banding" />Semua tender <b>{persen(banding[p])}</b></span>}
        <span>Tahun {tahun[p]}</span>
      </p>
      <svg height={tinggi} role="slider" tabIndex={0} aria-label="Pilih tahun pada grafik" aria-valuemin={tahun[0]} aria-valuemax={tahun[akhir]} aria-valuenow={pilih}
        aria-valuetext={`${pilih}, ${persen(utama[tahun.indexOf(pilih)])} mendekati HPS`}
        onPointerMove={(e) => setAktif(cari(e))} onPointerLeave={() => setAktif(null)} onClick={(e) => onPilih(tahun[cari(e)])} onKeyDown={tombol}>
        {garis.map((v) => (
          <g key={v}>
            <line x1={kiri} x2={lebar} y1={y(v)} y2={y(v)} className="kisi" />
            <text x={kiri - 8} y={y(v) + 4} textAnchor="end">{persen(v, 0)}</text>
          </g>
        ))}
        <line x1={x(p)} x2={x(p)} y1={atas} y2={tinggi - bawah} className="penunjuk" />
        {tahun.map((t, i) => (lebar > 520 || i % 3 === 0) && <text key={t} x={x(i)} y={tinggi - 8} textAnchor="middle" className={t === pilih ? "tebal" : ""}>{t}</text>)}
        {banding && <path d={jalur(banding)} className="jalur banding" />}
        {!utama.includes(null) && <path d={`${jalur(utama)}L${x(akhir)} ${y(0)}L${x(0)} ${y(0)}z`} className="isi" />}
        <path d={jalur(utama)} className="jalur utama" />
        {utama.map((v, i) => v != null && <circle key={i} cx={x(i)} cy={y(v)} r={i === p ? 6 : 3.5} className="titik" />)}
        {utama[p] != null && <text x={Math.min(x(p), lebar - 26)} y={y(utama[p]) - 14} textAnchor="middle" className="label-titik">{persen(utama[p])}</text>}
      </svg>
    </div>
  );
}

/** Batang mendatar, penuhnya selalu 100%. Kalau onPilih diisi, barisnya bisa diklik buat jadi filter. */
export function Batang({ data, pilih, onPilih }) {
  return (
    <ul className="batang">
      {data.map((d) => {
        const isi = (
          <>
            <span>{d.nama}</span><b>{persen(d.nilai)}</b>
            <span className="rel"><i className={d.sorot ? "sorot" : ""} style={{ width: `${d.nilai ?? 0}%` }} /></span>
          </>
        );
        return (
          <li key={d.nama} title={d.ket}>
            {onPilih ? <button type="button" aria-pressed={pilih === d.nama} onClick={() => onPilih(pilih === d.nama ? "" : d.nama)}>{isi}</button> : <div>{isi}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export const Sebaran = ({ data, jumlah }) => (
  <Batang data={JARAK.map((nama, i) => ({ nama, nilai: data[i], sorot: i === 0, ket: `${angka(jumlah[i])} tender` }))} />
);

/** Kolom per bulan, tahun yang dipilih dibanding tahun sebelumnya. */
export function Bulanan({ kini, lalu, tahun }) {
  const [ref, lebar] = useLebar();
  const [aktif, setAktif] = useState(null);
  const tinggi = 320, kiri = 52, atas = 10, bawah = 28;
  const garis = sumbu(Math.max(...kini, ...(lalu ?? [0])));
  const langkah = (lebar - kiri) / 12;
  const tebal = Math.min(14, langkah / 2 - 2);
  const y = (v) => tinggi - bawah - (v / garis.at(-1)) * (tinggi - atas - bawah);
  const kolom = (v, x, kelas) => v > 0 && <path d={`M${x} ${y(0)}V${Math.min(y(v) + 3, y(0))}q0-3 3-3h${tebal - 6}q3 0 3 3V${y(0)}z`} className={kelas} />;
  const ramai = kini.indexOf(Math.max(...kini));
  const p = aktif ?? ramai;
  return (
    <div ref={ref}>
      <p className="legenda">
        <span><i className="kotak-utama" />{tahun} <b>{angka(kini[p])}</b></span>
        {lalu && <span><i className="kotak-banding" />{tahun - 1} <b>{angka(lalu[p])}</b></span>}
        <span>{BULAN[p]}{aktif == null && ", bulan dengan tender terbanyak"}</span>
      </p>
      <svg height={tinggi} role="img" aria-label={`Tender per bulan ${tahun}: ${kini.map((v, i) => `${BULAN[i]} ${angka(v)}`).join(", ")}`} onPointerLeave={() => setAktif(null)}>
        {garis.map((v) => (
          <g key={v}>
            <line x1={kiri} x2={lebar} y1={y(v)} y2={y(v)} className="kisi" />
            <text x={kiri - 8} y={y(v) + 4} textAnchor="end">{angka(v)}</text>
          </g>
        ))}
        {BULAN.map((b, i) => {
          const tengah = kiri + langkah * (i + 0.5);
          return (
            <g key={b} onPointerEnter={() => setAktif(i)} onPointerDown={() => setAktif(i)}>
              <rect x={kiri + langkah * i} y={atas} width={langkah} height={tinggi - atas} className={aktif === i ? "latar-bulan aktif" : "latar-bulan"} />
              {lalu && kolom(lalu[i], tengah - tebal - 1, "kolom-banding")}
              {kolom(kini[i], lalu ? tengah + 1 : tengah - tebal / 2, "kolom-utama")}
              {(lebar > 460 || i % 2 === 0) && <text x={tengah} y={tinggi - 8} textAnchor="middle">{b}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const KOLOM = [["nama", "Instansi"], ["tender", "Tender"], ["nilai", "Nilai kontrak"], ["mentok", "Mendekati HPS"], ["hemat", "Efisiensi"]];
const PER_HALAMAN = 10;

export function TabelInstansi({ data, tingkat }) {
  const [cari, setCari] = useState("");
  const [urut, setUrut] = useState({ kolom: "nilai", naik: false });
  const [halaman, setHalaman] = useState(0);
  useEffect(() => setHalaman(0), [cari, tingkat, urut]);
  const hasil = susunTabel(data, { cari, tingkat, ...urut });
  const jumlahHalaman = Math.max(1, Math.ceil(hasil.length / PER_HALAMAN));
  const awal = halaman * PER_HALAMAN;
  const klik = (kolom) => setUrut((u) => ({ kolom, naik: u.kolom === kolom ? !u.naik : kolom === "nama" }));
  return (
    <>
      <input className="cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama instansi" aria-label="Cari nama instansi" />
      <div className="gulir" tabIndex={0} role="region" aria-label="Tabel instansi">
        <table>
          <thead><tr>{KOLOM.map(([k, label]) => (
            <th key={k} scope="col" aria-sort={urut.kolom === k ? (urut.naik ? "ascending" : "descending") : undefined}>
              <button type="button" onClick={() => klik(k)}>{label}<span aria-hidden="true">{urut.kolom === k ? (urut.naik ? " ↑" : " ↓") : ""}</span></button>
            </th>
          ))}</tr></thead>
          <tbody>
            {hasil.slice(awal, awal + PER_HALAMAN).map((d) => (
              <tr key={d.nama}>
                <th scope="row">{d.nama}</th>
                <td>{angka(d.tender)}</td>
                <td>{rupiah(d.nilai)}</td>
                <td><span className="sel"><span className="rel"><i className="sorot" style={{ width: `${d.mentok}%` }} /></span>{persen(d.mentok)}</span></td>
                <td>{persen(d.hemat)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!hasil.length && <p className="kosong">Instansi tidak ditemukan. Periksa kembali kata kunci. Instansi dengan kurang dari 100 tender tidak ditampilkan.</p>}
      </div>
      <div className="halaman">
        <span aria-live="polite">{hasil.length ? `${awal + 1}–${Math.min(awal + PER_HALAMAN, hasil.length)} dari ${angka(hasil.length)} instansi` : "0 instansi"}</span>
        <div>
          <button type="button" className="tombol" disabled={!halaman} onClick={() => setHalaman(halaman - 1)}>Sebelumnya</button>
          <button type="button" className="tombol" disabled={halaman >= jumlahHalaman - 1} onClick={() => setHalaman(halaman + 1)}>Berikutnya</button>
        </div>
      </div>
    </>
  );
}
