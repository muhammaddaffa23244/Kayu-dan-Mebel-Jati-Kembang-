"use client";

import { useState } from "react";
import type { BarisHarian } from "@/lib/google-inti";

/*
 * [TAMBAHAN] Grafik harian pengujian SEO: satu angka per tampilan (dipilih lewat tombol),
 * sumbu tanggal 29 Des 2026 – 25 Jan 2027, area "sesudah SEO" diberi latar & garis pemisah 12 Jan.
 */

type Metrik = "tayangan" | "klik" | "sesiOrganik" | "sesi" | "pengguna";
const METRIK: { kunci: Metrik; label: string; satuan: string }[] = [
  { kunci: "tayangan", label: "Tayangan", satuan: "tayangan" },
  { kunci: "klik", label: "Klik", satuan: "klik" },
  { kunci: "sesiOrganik", label: "Sesi dari Google", satuan: "sesi dari pencarian Google" },
  { kunci: "sesi", label: "Semua kunjungan", satuan: "sesi" },
  { kunci: "pengguna", label: "Pengguna", satuan: "pengguna" },
];

const AWAL = "2026-12-29";
const BATAS = "2027-01-12";
const AKHIR = "2027-01-25";

function geser(t: string, n: number) {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const semuaTanggal = (() => {
  const out: string[] = [];
  for (let t = AWAL; t <= AKHIR; t = geser(t, 1)) out.push(t);
  return out;
})();
const tglPendek = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const tglPanjang = (t: string) =>
  new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const bil = (n: number) => n.toLocaleString("id-ID");

export function GrafikCatatanHarian({ baris }: { baris: BarisHarian[] }) {
  const [metrik, setMetrik] = useState<Metrik>("tayangan");
  const m = METRIK.find((x) => x.kunci === metrik)!;
  const peta = new Map(baris.map((b) => [b.tanggal, b]));
  const maks = Math.max(0, ...baris.map((b) => b[metrik]));
  const iBatas = semuaTanggal.indexOf(BATAS);
  const lebarSesudah = ((semuaTanggal.length - iBatas) / semuaTanggal.length) * 100;
  const adaSementara = baris.some((b) => !b.final);

  return (
    <figure>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <figcaption className="text-sm font-semibold text-kayu-900">{m.label} per hari</figcaption>
        <div role="group" aria-label="Pilih angka yang ditampilkan" className="flex flex-wrap gap-1.5">
          {METRIK.map((x) => (
            <button
              key={x.kunci}
              type="button"
              aria-pressed={x.kunci === metrik}
              onClick={() => setMetrik(x.kunci)}
              className={`chip ${x.kunci === metrik ? "chip-aktif" : ""}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto overscroll-x-contain pb-1">
        <div style={{ minWidth: `${semuaTanggal.length * 14}px` }}>
          <div className="flex text-[11px] font-medium text-stone-600">
            <span style={{ width: `${100 - lebarSesudah}%` }} className="pl-1">Sebelum SEO</span>
            <span style={{ width: `${lebarSesudah}%` }} className="border-l-2 border-dashed border-kayu-400 pl-2 text-kayu-800">
              Sesudah SEO<span className="hidden sm:inline"> · konten dipublikasikan 12 Jan</span>
            </span>
          </div>
          <div className="relative mt-1 h-48 border-b border-kayu-300">
            <span aria-hidden className="absolute inset-y-0 right-0 border-l-2 border-dashed border-kayu-400 bg-kayu-50/80" style={{ width: `${lebarSesudah}%` }} />
            <span aria-hidden className="absolute left-1 top-0 text-[11px] tabular-nums text-stone-500">{maks > 0 ? `maks ${bil(maks)}` : ""}</span>
            {baris.length === 0 && (
              <p className="absolute inset-x-0 top-1/3 px-4 text-center text-sm text-stone-500">Belum ada hari yang tercatat.</p>
            )}
            {baris.length > 0 && maks === 0 && (
              <p className="absolute inset-x-0 top-1/3 px-4 text-center text-sm text-stone-500">Google belum mencatat {m.satuan} pada hari-hari yang sudah lewat.</p>
            )}
            <ol className="relative flex h-full items-end pt-5" aria-label={`${m.label} per hari, 29 Desember 2026 sampai 25 Januari 2027`}>
              {semuaTanggal.map((t) => {
                const b = peta.get(t);
                const nilai = b ? b[metrik] : 0;
                const tinggi = b && maks > 0 ? (nilai / maks) * 100 : 0;
                const ket = b ? `${tglPanjang(t)}: ${bil(nilai)} ${m.satuan}${b.final ? "" : " (sementara)"}` : `${tglPanjang(t)}: belum tercatat`;
                return (
                  <li key={t} tabIndex={0} aria-label={ket} className="group relative flex h-full flex-1 items-end justify-center px-px outline-none">
                    <span aria-hidden className="absolute inset-0 rounded-md transition-colors group-hover:bg-kayu-100/70 group-focus:bg-kayu-100/70" />
                    {b && (
                      <span
                        aria-hidden
                        className={`relative w-full max-w-5 rounded-t-[4px] transition-colors group-hover:bg-kayu-800 group-focus:bg-kayu-800 ${
                          b.final ? "bg-[#a86f1d]" : "bg-[repeating-linear-gradient(45deg,#a86f1d_0_3px,#e7c792_3px_6px)]"
                        }`}
                        style={{ height: `${Math.max(tinggi, nilai > 0 ? 2 : 0)}%` }}
                      />
                    )}
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute z-10 w-max max-w-52 rounded-lg bg-kayu-950 px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100"
                      style={{ bottom: `calc(${Math.min(tinggi, 60)}% + 8px)` }}
                    >
                      <span className="block font-semibold">{tglPanjang(t)}</span>
                      {b ? (
                        <>
                          {bil(nilai)} {m.satuan}
                          {!b.final && <span className="block text-kayu-200">Angka sementara, final 3 hari kemudian</span>}
                        </>
                      ) : (
                        "Belum tercatat"
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div aria-hidden className="mt-1.5 flex h-4 text-[11px] text-stone-500">
            {semuaTanggal.map((t, i) => (
              <span key={t} className="relative flex-1">
                {(i % 7 === 0 || t === AKHIR) && (
                  <span className={`absolute top-0 whitespace-nowrap ${i === 0 ? "left-0" : t === AKHIR ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                    {tglPendek(t)}
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
      {adaSementara && (
        <p className="mt-2 flex items-center gap-2 text-xs text-stone-600">
          <span aria-hidden className="inline-block h-3 w-3 rounded-[3px] bg-[repeating-linear-gradient(45deg,#a86f1d_0_3px,#e7c792_3px_6px)]" />
          Batang bergaris: angka sementara. Search Console baru final sekitar 3 hari setelah tanggalnya.
        </p>
      )}
    </figure>
  );
}
