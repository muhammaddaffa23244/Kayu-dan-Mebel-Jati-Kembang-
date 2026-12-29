import type React from "react";
import { TAHUN_BERDIRI, TAHUN_BERDIRI_AKHIR, TAHUN_BERDIRI_AWAL, TAHUN_MULAI } from "@/lib/sejarah";

/*
 * Penampang batang kayu jati: satu lingkar untuk setiap tahun sejak usaha dimulai (2004).
 * Pusat = 2004 (kulakan), lingkar terang = 2007/2008 (berdiri), kulit luar = tahun ini.
 * Jumlah lingkar dihitung dari tahun berjalan, jadi gambar ikut "tumbuh" setiap tahun.
 * Bentuk lingkar sedikit lonjong dan bergelombang seperti potongan kayu asli; titiknya dihitung
 * dengan rumus tetap (bukan acak) agar hasil server dan browser selalu sama.
 */

const PUSAT = 200;
const R_PUSAT = 9;
const R_LUAR = 178;
const TITIK = 120;

function jejari(r: number, sudut: number, i: number) {
  // Gelombang besar sama untuk semua lingkar (lingkar tidak saling memotong), gelombang kecil berbeda tiap lingkar.
  const besar = 0.034 * Math.sin(2 * sudut + 0.6) + 0.018 * Math.sin(3 * sudut + 2.1);
  const kecil = 0.006 * Math.sin(7 * sudut + i * 1.7) * Math.min(1, r / 60);
  return r * (1 + besar + kecil);
}

function jalurLingkar(r: number, i: number) {
  let d = "";
  for (let t = 0; t < TITIK; t++) {
    const sudut = (t / TITIK) * Math.PI * 2;
    const rr = jejari(r, sudut, i);
    const x = (PUSAT + rr * Math.cos(sudut)).toFixed(1);
    const y = (PUSAT + rr * Math.sin(sudut)).toFixed(1);
    d += `${t === 0 ? "M" : "L"}${x} ${y}`;
  }
  return `${d}Z`;
}

export function LingkarTahun({ tahunIni, className = "", keterangan = true }: { tahunIni: number; className?: string; keterangan?: boolean }) {
  const jumlah = Math.max(1, tahunIni - TAHUN_MULAI);
  const langkah = (R_LUAR - R_PUSAT) / jumlah;
  const lingkar = Array.from({ length: jumlah }, (_, k) => {
    const i = k + 1;
    const tahun = TAHUN_MULAI + i;
    return { i, tahun, d: jalurLingkar(R_PUSAT + langkah * i, i) };
  });
  const kulit = jalurLingkar(R_LUAR + 7, jumlah + 1);

  return (
    <figure className={`lingkar-tahun ${className}`}>
      <svg
        viewBox="0 0 400 400"
        role="img"
        aria-label={`Penampang kayu jati dengan ${jumlah} lingkar tahun, dari ${TAHUN_MULAI} sampai ${tahunIni}`}
        className="h-auto w-full overflow-visible"
      >
        <defs>
          <radialGradient id="lt-serat" cx="47%" cy="49%" r="55%">
            <stop offset="0%" stopColor="#e5b868" />
            <stop offset="45%" stopColor="#d9a046" />
            <stop offset="80%" stopColor="#b98b5e" />
            <stop offset="100%" stopColor="#8a5a2b" />
          </radialGradient>
        </defs>
        {/* Kulit kayu */}
        <path d={kulit} className="lt-tumbuh" fill="#2b1d12" stroke="#5a3720" strokeWidth="3" style={{ "--i": 0 } as React.CSSProperties} />
        <path d={jalurLingkar(R_LUAR, jumlah)} className="lt-tumbuh" fill="url(#lt-serat)" style={{ "--i": 0 } as React.CSSProperties} />
        {lingkar.map((l) => {
          const berdiri = l.tahun === TAHUN_BERDIRI_AWAL || l.tahun === TAHUN_BERDIRI_AKHIR;
          return (
            <path
              key={l.i}
              d={l.d}
              fill="none"
              className={`lt-tumbuh ${berdiri ? "lt-berdiri" : "lt-biasa"}`}
              style={{ "--i": l.i } as React.CSSProperties}
            />
          );
        })}
        {/* Hati kayu = tahun mulai */}
        <circle cx={PUSAT} cy={PUSAT} r={R_PUSAT - 2} className="lt-pusat" fill="#4a2e1a" />
      </svg>
      {keterangan && <figcaption className="mt-5">
        <p className="text-sm text-kayu-300">Satu lingkar untuk setiap tahun sejak {TAHUN_MULAI}</p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-kayu-100">
          <li data-tanda="pusat" className="lt-label flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-kayu-900 ring-2 ring-madu-300" />
            <span><b className="font-semibold tabular-nums text-white">{TAHUN_MULAI}</b> di pusat</span>
          </li>
          <li data-tanda="berdiri" className="lt-label flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border-2 border-kayu-50" />
            <span><b className="font-semibold tabular-nums text-white">{TAHUN_BERDIRI}</b> lingkar terang</span>
          </li>
          <li data-tanda="luar" className="lt-label flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border-[3px] border-kayu-950 bg-kayu-700" />
            <span><b className="font-semibold tabular-nums text-white">{tahunIni}</b> kulit luar</span>
          </li>
        </ul>
      </figcaption>}
    </figure>
  );
}
