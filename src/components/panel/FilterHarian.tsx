"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { BarisHarian } from "@/lib/google-inti";
import { AlurBelanja } from "./AlurBelanja";

/*
 * [TAMBAHAN] Filter per hari untuk catatan harian pengujian SEO (panel Admin & Superadmin).
 * Pilih satu tanggal untuk melihat semua angkanya beserta perubahan dari hari sebelumnya,
 * dan saring tabel per fase (sebelum / sesudah SEO).
 */

type Fase = "semua" | "sebelum" | "sesudah";

const bil = (n: number) => n.toLocaleString("id-ID");
const desimal = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const persen = (n: number) => `${desimal(n)}%`;
const lama = (detik: number) => {
  const d = Math.round(detik);
  return d >= 60 ? `${Math.floor(d / 60)} mnt ${String(d % 60).padStart(2, "0")} dtk` : `${d} dtk`;
};
const tgl = (t: string, opsi: Intl.DateTimeFormatOptions) => new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { ...opsi, timeZone: "UTC" });
const tglPanjang = (t: string) => tgl(t, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const tglPilihan = (t: string) => tgl(t, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const tglTabel = (t: string) => tgl(t, { day: "numeric", month: "short", year: "numeric" });

const ctr = (b: BarisHarian) => (b.tayangan > 0 ? (b.klik / b.tayangan) * 100 : 0);
const rataKunjungan = (b: BarisHarian) => (b.sesi > 0 ? b.durasi / b.sesi : 0);
const rasioAktif = (b: BarisHarian) => (b.sesi > 0 ? (b.sesiAktif / b.sesi) * 100 : 0);

type Angka = {
  label: string;
  ambil: (b: BarisHarian) => number;
  tampil: (n: number) => string;
  /** Tidak bermakna bila false (mis. posisi tanpa tayangan). */
  ada?: (b: BarisHarian) => boolean;
  turunLebihBaik?: boolean;
  sumber: "Search Console" | "Analytics";
};

const ANGKA: Angka[] = [
  { label: "Tayangan di Google", ambil: (b) => b.tayangan, tampil: bil, sumber: "Search Console" },
  { label: "Klik dari Google", ambil: (b) => b.klik, tampil: bil, sumber: "Search Console" },
  { label: "CTR", ambil: ctr, tampil: persen, ada: (b) => b.tayangan > 0, sumber: "Search Console" },
  { label: "Posisi rata-rata", ambil: (b) => b.posisi, tampil: desimal, ada: (b) => b.tayangan > 0, turunLebihBaik: true, sumber: "Search Console" },
  { label: "Pengguna", ambil: (b) => b.pengguna, tampil: bil, sumber: "Analytics" },
  { label: "Semua kunjungan", ambil: (b) => b.sesi, tampil: bil, sumber: "Analytics" },
  { label: "Kunjungan dari Google", ambil: (b) => b.sesiOrganik, tampil: bil, sumber: "Analytics" },
  { label: "Halaman dibuka", ambil: (b) => b.event.page_view, tampil: bil, sumber: "Analytics" },
  { label: "Lama kunjungan rata-rata", ambil: rataKunjungan, tampil: lama, ada: (b) => b.sesi > 0, sumber: "Analytics" },
  { label: "Sesi aktif", ambil: rasioAktif, tampil: persen, ada: (b) => b.sesi > 0, sumber: "Analytics" },
  { label: "Produk dilihat", ambil: (b) => b.event.view_item, tampil: bil, sumber: "Analytics" },
  { label: "Masuk keranjang", ambil: (b) => b.event.add_to_cart, tampil: bil, sumber: "Analytics" },
  { label: "Mulai checkout", ambil: (b) => b.event.begin_checkout, tampil: bil, sumber: "Analytics" },
  { label: "Pembelian", ambil: (b) => b.event.purchase, tampil: bil, sumber: "Analytics" },
];

function Selisih({ angka, kini, lalu }: { angka: Angka; kini: BarisHarian; lalu?: BarisHarian }) {
  if (!lalu) return <span className="text-stone-500">hari pertama tercatat</span>;
  const adaKini = angka.ada?.(kini) ?? true;
  const adaLalu = angka.ada?.(lalu) ?? true;
  if (!adaKini || !adaLalu) return <span className="text-stone-500">belum bisa dibandingkan</span>;
  const a = angka.ambil(lalu);
  const b = angka.ambil(kini);
  if (Math.abs(b - a) < 0.05) return <span className="text-stone-500">sama dengan kemarin</span>;
  const membaik = angka.turunLebihBaik ? b < a : b > a;
  const teks = a !== 0 ? `${b > a ? "+" : ""}${desimal(((b - a) / Math.abs(a)) * 100)}%` : "naik dari 0";
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${membaik ? "text-green-700" : "text-red-700"}`}>
      <Icon name={membaik ? "centang" : "peringatan"} className="h-3.5 w-3.5" />
      {teks} <span className="hidden font-normal text-stone-500 sm:inline">dari hari sebelumnya</span>
    </span>
  );
}

const FASE: { kunci: Fase; label: string }[] = [
  { kunci: "semua", label: "Semua hari" },
  { kunci: "sebelum", label: "Sebelum SEO" },
  { kunci: "sesudah", label: "Sesudah SEO" },
];

export function FilterHarian({ baris, hrefPdf }: { baris: BarisHarian[]; hrefPdf?: string }) {
  const [fase, setFase] = useState<Fase>("semua");
  const tampil = useMemo(() => (fase === "semua" ? baris : baris.filter((b) => b.fase === fase)), [baris, fase]);
  // Bawaan: hari terbaru yang sudah tercatat.
  const [dipilih, setDipilih] = useState<string>(() => baris.at(-1)?.tanggal ?? "");
  const aktif = tampil.find((b) => b.tanggal === dipilih) ?? tampil.at(-1);
  const urutan = aktif ? baris.findIndex((b) => b.tanggal === aktif.tanggal) : -1;
  const lalu = urutan > 0 ? baris[urutan - 1] : undefined;
  const posisiDiTampil = aktif ? tampil.indexOf(aktif) : -1;

  const pilihFase = (f: Fase) => {
    setFase(f);
    const daftar = f === "semua" ? baris : baris.filter((b) => b.fase === f);
    if (!daftar.some((b) => b.tanggal === dipilih)) setDipilih(daftar.at(-1)?.tanggal ?? "");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-kayu-900">Lihat per hari</h3>
          <p className="mt-0.5 text-xs text-stone-500">Pilih tanggal untuk melihat semua angkanya. Persen hijau/merah = perubahan dari hari sebelumnya.</p>
        </div>
        <div role="group" aria-label="Saring fase" className="flex flex-wrap gap-1.5">
          {FASE.map((f) => {
            const jumlah = f.kunci === "semua" ? baris.length : baris.filter((b) => b.fase === f.kunci).length;
            return (
              <button
                key={f.kunci}
                type="button"
                aria-pressed={fase === f.kunci}
                onClick={() => pilihFase(f.kunci)}
                className={`chip ${fase === f.kunci ? "chip-aktif" : ""}`}
              >
                {f.label} <span className="tabular-nums opacity-70">{jumlah}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!aktif ? (
        <p className="rounded-xl bg-kayu-50 px-4 py-3 text-sm text-stone-700 ring-1 ring-kayu-100">
          {fase === "sesudah" ? "Periode sesudah SEO mulai 14 Jan 2027. Hari pertamanya tercatat otomatis lewat tengah malam 15 Jan." : "Belum ada hari yang tercatat pada fase ini."}
        </p>
      ) : (
        <>
          <div className="rounded-2xl bg-kayu-50/70 p-4 ring-1 ring-kayu-100 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-kayu-700">{aktif.fase === "sebelum" ? "Sebelum SEO" : "Sesudah SEO"}</p>
                <p className="font-display text-lg font-bold text-kayu-950">{tglPanjang(aktif.tanggal)}</p>
                <p className="mt-0.5 text-xs text-stone-500">
                  {aktif.final ? (
                    "Data final"
                  ) : (
                    <span className="text-amber-700">Data sementara: Search Console masih bisa berubah sampai sekitar 3 hari setelah tanggal ini</span>
                  )}
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
                <div className="flex min-w-0 basis-full items-center gap-1.5 sm:basis-auto">
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  disabled={posisiDiTampil <= 0}
                  onClick={() => setDipilih(tampil[posisiDiTampil - 1].tanggal)}
                  aria-label="Hari sebelumnya"
                >
                  <Icon name="panah" className="h-4 w-4 rotate-180" />
                </button>
                <label className="sr-only" htmlFor="pilih-hari-seo">Pilih tanggal</label>
                <select
                  id="pilih-hari-seo"
                  className="input h-9 min-w-0 flex-1 py-1 text-sm sm:flex-none"
                  value={aktif.tanggal}
                  onChange={(e) => setDipilih(e.target.value)}
                >
                  {tampil.map((b) => (
                    <option key={b.tanggal} value={b.tanggal}>
                      {tglPilihan(b.tanggal)}
                      {b.final ? "" : " (sementara)"}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  disabled={posisiDiTampil >= tampil.length - 1}
                  onClick={() => setDipilih(tampil[posisiDiTampil + 1].tanggal)}
                  aria-label="Hari berikutnya"
                >
                  <Icon name="panah" className="h-4 w-4" />
                </button>
                </div>
                {hrefPdf && (
                  <a
                    href={`${hrefPdf}?tanggal=${aktif.tanggal}`}
                    className="btn-outline btn-sm w-full justify-center sm:w-auto"
                    download
                    aria-label={`Unduh PDF rekap ${tglPanjang(aktif.tanggal)}`}
                  >
                    <Icon name="struk" className="h-4 w-4" aria-hidden />
                    Unduh PDF
                  </a>
                )}
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {ANGKA.map((a) => {
                const ada = a.ada?.(aktif) ?? true;
                return (
                  <div key={a.label} className="rounded-xl bg-white p-3 ring-1 ring-kayu-100">
                    <dt className="flex items-baseline justify-between gap-2 text-xs text-stone-600">
                      <span>{a.label}</span>
                      <span className="hidden text-[11px] text-stone-500 sm:inline">{a.sumber}</span>
                    </dt>
                    <dd className="mt-1 text-xl font-semibold tabular-nums text-kayu-950">{ada ? a.tampil(a.ambil(aktif)) : "-"}</dd>
                    <dd className="mt-1 text-[11px] leading-snug">
                      <Selisih angka={a} kini={aktif} lalu={lalu} />
                    </dd>
                  </div>
                );
              })}
            </dl>
            <div className="mt-4">
              <AlurBelanja data={aktif} judul={`Sampai mana pengunjung pada ${tglPilihan(aktif.tanggal)}`} />
            </div>
          </div>

          <div className="table-wrap max-h-96 overflow-y-auto overscroll-contain">
            <table className="table">
              <caption className="sr-only">Catatan per hari, {FASE.find((f) => f.kunci === fase)?.label}</caption>
              <thead>
                <tr>
                  <th>Tanggal</th><th>Fase</th><th className="text-right">Tayangan</th><th className="text-right">Klik</th>
                  <th className="text-right">Posisi</th><th className="text-right">Kunjungan Google</th><th className="text-right">Pengguna</th>
                  <th className="text-right">Halaman dibuka</th><th className="text-right">Lama kunjungan</th>
                  <th className="text-right">Produk dilihat</th><th className="text-right">Keranjang</th><th className="text-right">Checkout</th>
                  <th className="text-right">Beli</th><th>Data</th>
                </tr>
              </thead>
              <tbody>
                {tampil.map((b) => {
                  const terpilih = b.tanggal === aktif.tanggal;
                  return (
                    <tr key={b.tanggal} className={terpilih ? "bg-madu-100/60" : undefined} aria-current={terpilih ? "date" : undefined}>
                      <td className="whitespace-nowrap">
                        <button type="button" onClick={() => setDipilih(b.tanggal)} className="link text-left" aria-label={`Lihat ${tglPanjang(b.tanggal)}`}>
                          {tglTabel(b.tanggal)}
                        </button>
                      </td>
                      <td>{b.fase === "sebelum" ? "Sebelum" : "Sesudah"}</td>
                      <td className="text-right tabular-nums">{bil(b.tayangan)}</td>
                      <td className="text-right tabular-nums">{bil(b.klik)}</td>
                      <td className="text-right tabular-nums">{b.tayangan > 0 ? desimal(b.posisi) : "-"}</td>
                      <td className="text-right tabular-nums">{bil(b.sesiOrganik)}</td>
                      <td className="text-right tabular-nums">{bil(b.pengguna)}</td>
                      <td className="text-right tabular-nums">{bil(b.event.page_view)}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">{b.sesi > 0 ? lama(rataKunjungan(b)) : "-"}</td>
                      <td className="text-right tabular-nums">{bil(b.event.view_item)}</td>
                      <td className="text-right tabular-nums">{bil(b.event.add_to_cart)}</td>
                      <td className="text-right tabular-nums">{bil(b.event.begin_checkout)}</td>
                      <td className="text-right tabular-nums">{bil(b.event.purchase)}</td>
                      <td>{b.final ? "Final" : <span className="text-amber-700">Sementara</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
