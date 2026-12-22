import type { CSSProperties } from "react";
import { formatRupiah } from "@/lib/format";
import { labelKunci, labelSumbu, type TitikPendapatan } from "@/lib/statistik";

/** Rupiah ringkas untuk sumbu & label (mis. Rp1,2 jt, Rp850 rb). */
function ringkas(n: number): string {
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000).toLocaleString("id-ID")} rb`;
  return `Rp${n.toLocaleString("id-ID")}`;
}

/** Batas atas sumbu yang "bulat" (1, 2, 2,5, 5 × 10^n) agar garis bantu mudah dibaca. */
function batasBulat(maks: number): number {
  if (maks <= 0) return 1_000_000;
  const p = 10 ** Math.floor(Math.log10(maks));
  return ([1, 2, 2.5, 5, 10].find((k) => k * p >= maks) ?? 10) * p;
}

/**
 * Grafik batang pendapatan lunas (satu seri, warna madu). Dirender di server tanpa JavaScript:
 * tooltip muncul saat kolom diarahkan kursor atau difokuskan keyboard; tabel data tersedia di bawahnya.
 */
export function GrafikPendapatan({ data, judul, keterangan }: { data: TitikPendapatan[]; judul: string; keterangan?: string }) {
  const maks = Math.max(0, ...data.map((d) => d.total));
  const atas = batasBulat(maks);
  const garis = [atas, atas / 2, 0];
  const iMaks = maks > 0 ? data.findIndex((d) => d.total === maks) : -1;
  const langkah = Math.max(1, Math.ceil(data.length / 8));
  const totalPeriode = data.reduce((s, d) => s + d.total, 0);
  const pesananPeriode = data.reduce((s, d) => s + d.jumlah, 0);

  return (
    <figure className="card-pad">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="h-section">{judul}</span>
        <span className="text-sm text-stone-600">
          {formatRupiah(totalPeriode)} dari {pesananPeriode} pesanan lunas
        </span>
        {keterangan && <span className="w-full text-xs text-stone-500">{keterangan}</span>}
      </figcaption>

      <div className="mt-5 flex gap-3">
        {/* Sumbu nilai */}
        <div aria-hidden className="relative mt-5 h-48 w-14 shrink-0 text-right text-[11px] text-stone-500">
          {garis.map((g, i) => (
            <span key={g} className="absolute right-0 -translate-y-1/2" style={{ top: `${(i / (garis.length - 1)) * 100}%` }}>
              {g === 0 ? "0" : ringkas(g)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-1 pt-5">
          <div className="relative h-48" style={{ minWidth: `${data.length * 8}px` }}>
            {garis.map((g, i) => (
              <span
                key={g}
                aria-hidden
                className={`absolute inset-x-0 h-px ${g === 0 ? "bg-kayu-300" : "bg-kayu-100"}`}
                style={{ top: `${(i / (garis.length - 1)) * 100}%` }}
              />
            ))}
            {maks === 0 && (
              <p className="absolute inset-x-0 top-1/3 text-center text-sm text-stone-500">Belum ada pembayaran lunas pada periode ini.</p>
            )}
            <ol className="relative flex h-full items-end" aria-label={`${judul}, ${data.length} titik data`}>
              {data.map((d, i) => {
                const tinggi = (d.total / atas) * 100;
                const label = labelKunci(d.kunci);
                return (
                  <li
                    key={d.kunci}
                    tabIndex={0}
                    aria-label={`${label}: ${formatRupiah(d.total)}, ${d.jumlah} pesanan lunas`}
                    className="group relative flex h-full flex-1 cursor-default items-end justify-center px-px outline-none"
                  >
                    <span aria-hidden className="absolute inset-0 rounded-md transition-colors group-hover:bg-kayu-50 group-focus-visible:bg-kayu-50" />
                    <span
                      aria-hidden
                      className="batang relative w-full max-w-6 rounded-t-[4px] bg-[#a86f1d] transition-colors group-hover:bg-kayu-800 group-focus-visible:bg-kayu-800"
                      style={{ height: `${tinggi}%`, "--i": Math.min(i, 16) } as CSSProperties}
                    />
                    {i === iMaks && (
                      <span aria-hidden className={`pointer-events-none absolute whitespace-nowrap text-[11px] font-semibold text-kayu-900 transition-opacity group-hover:opacity-0 ${i >= data.length - 2 && data.length > 4 ? "right-0" : ""}`} style={{ bottom: `calc(${tinggi}% + 4px)` }}>
                        {ringkas(d.total)}
                      </span>
                    )}
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute z-10 w-max max-w-48 translate-y-1 rounded-lg bg-kayu-950 px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
                      style={{ bottom: `calc(${Math.min(tinggi, 70)}% + 10px)` }}
                    >
                      <span className="block font-semibold">{label}</span>
                      {formatRupiah(d.total)} • {d.jumlah} pesanan
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
          <div aria-hidden className="mt-2 flex h-4 text-[11px] text-stone-500" style={{ minWidth: `${data.length * 8}px` }}>
            {data.map((d, i) => {
              // Label terakhir selalu tampil; label biasa yang terlalu dekat dengannya disembunyikan agar tidak bertumpuk.
              // Di HP hanya separuh label (setiap langkah kedua) yang tampil karena kolomnya sempit.
              const terakhir = i === data.length - 1;
              const tampil = terakhir || (i % langkah === 0 && data.length - 1 - i >= langkah);
              const hpSembunyi = !terakhir && i !== 0 && ((i / langkah) % 2 === 1 || data.length - 1 - i < langkah * 2);
              const posisi = i === 0 ? "left-0" : i === data.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
              return (
                <span key={d.kunci} className="relative flex-1">
                  {tampil && <span className={`absolute top-0 whitespace-nowrap ${posisi} ${hpSembunyi ? "max-sm:hidden" : ""}`}>{labelSumbu(d.kunci)}</span>}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer select-none py-1 text-xs pointer-coarse:py-2.5 font-semibold text-kayu-800 hover:underline">Lihat sebagai tabel</summary>
        <div className="table-wrap mt-2 max-h-64 overflow-y-auto overscroll-contain">
          <table className="table">
            <thead>
              <tr><th>Periode</th><th className="text-right">Pesanan lunas</th><th className="text-right">Pendapatan</th></tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.kunci}>
                  <td>{labelKunci(d.kunci)}</td>
                  <td className="text-right">{d.jumlah}</td>
                  <td className="text-right">{formatRupiah(d.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
