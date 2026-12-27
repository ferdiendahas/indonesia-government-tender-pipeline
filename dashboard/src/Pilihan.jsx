import { useEffect, useId, useRef, useState } from "react";

/** Dropdown buatan sendiri, karena daftar bawaan browser nggak bisa ikut tema. Bisa dipakai lewat keyboard. */
export function Pilihan({ label, nilai, opsi, onPilih }) {
  const [buka, setBuka] = useState(false);
  const [sorot, setSorot] = useState(0);
  const wadah = useRef(null);
  const daftar = useRef(null);
  const ketik = useRef({ teks: "", waktu: 0 });
  const id = useId();
  const kini = opsi.findIndex((o) => o.nilai === nilai);

  const bukaDaftar = () => { setSorot(kini); setBuka(true); };
  const ambil = (i) => { onPilih(opsi[i].nilai); setBuka(false); };
  useEffect(() => { if (buka) daftar.current.children[sorot]?.scrollIntoView({ block: "nearest" }); }, [buka, sorot]);

  // Klik di luar nutup daftarnya. Nggak cukup pakai onBlur, karena Safari nggak ngasih fokus ke tombol yang diklik.
  useEffect(() => {
    if (!buka) return;
    const diLuar = (e) => { if (!wadah.current.contains(e.target)) setBuka(false); };
    document.addEventListener("pointerdown", diLuar);
    return () => document.removeEventListener("pointerdown", diLuar);
  }, [buka]);

  const tombol = (e) => {
    const akhir = opsi.length - 1;
    if (!buka) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); bukaDaftar(); }
      return;
    }
    const pindah = { ArrowDown: Math.min(akhir, sorot + 1), ArrowUp: Math.max(0, sorot - 1), Home: 0, End: akhir }[e.key];
    if (pindah != null) { e.preventDefault(); setSorot(pindah); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ambil(sorot); }
    else if (e.key === "Escape") { e.preventDefault(); setBuka(false); }
    else if (e.key.length === 1) {
      const k = ketik.current;
      k.teks = (e.timeStamp - k.waktu < 600 ? k.teks : "") + e.key.toLowerCase();
      k.waktu = e.timeStamp;
      const i = opsi.findIndex((o) => o.teks.toLowerCase().startsWith(k.teks));
      if (i >= 0) setSorot(i);
    }
  };

  return (
    <div className="pilihan" ref={wadah}>
      <button type="button" role="combobox" aria-label={label} aria-haspopup="listbox" aria-expanded={buka} aria-controls={id} aria-activedescendant={buka ? `${id}-${sorot}` : undefined}
        onClick={(e) => { e.currentTarget.focus(); buka ? setBuka(false) : bukaDaftar(); }} onKeyDown={tombol} onBlur={() => setBuka(false)}>
        <span>{opsi[kini].teks}</span>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" /></svg>
      </button>
      {buka && (
        <ul ref={daftar} id={id} role="listbox" aria-label={label} onPointerDown={(e) => e.preventDefault()}>
          {opsi.map((o, i) => (
            <li key={o.nilai} id={`${id}-${i}`} role="option" aria-selected={i === kini} className={i === sorot ? "sorot" : ""} onPointerMove={() => setSorot(i)} onClick={() => ambil(i)}>
              <span>{o.teks}</span>{o.ket && <small>{o.ket}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
