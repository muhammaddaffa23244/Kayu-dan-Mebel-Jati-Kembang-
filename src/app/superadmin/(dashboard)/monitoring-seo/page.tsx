import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { Suspense } from "react";
import { StatusGoogle, StatusGoogleMemuat } from "@/components/panel/StatusGoogle";
import { ambilCatatanHarianSekarang, hapusCatatanSeo, simpanCatatanDariGoogle, simpanCatatanSeo } from "@/actions/superadmin";
import { CatatanHarian } from "@/components/panel/CatatanHarian";
import { KoneksiAkunGoogle } from "@/components/panel/KoneksiAkunGoogle";
import { RekapDrive } from "@/components/panel/RekapDrive";
import { DataGoogleLengkap, DataGoogleMemuat } from "@/components/panel/DataGoogle";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { PilihTanggal } from "@/components/ui/PilihTanggal";
import { FlashMessage } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatTanggal } from "@/lib/format";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Monitoring SEO" };

/*
 * Monitoring & evaluasi SEO (Use Case Superadmin "Monitoring & Evaluasi SEO (GSC & Analytics)",
 * Subbab 3.8.2, Tabel 3.9). Data impressions, clicks, dan average position diambil langsung dari
 * API Google Search Console (tombol "Simpan ke catatan") atau disalin manual dari laporan Performa;
 * CTR dihitung = clicks / impressions × 100%. Website tidak membuat atau memperkirakan angka sendiri.
 */

type Catatan = {
  id_catatan: number;
  fase: "sebelum" | "sesudah";
  periode_mulai: Date;
  periode_selesai: Date;
  impressions: number;
  clicks: number;
  average_position: number;
  catatan: string | null;
};

const ctr = (clicks: number, imp: number) => (imp > 0 ? `${((clicks / imp) * 100).toFixed(1).replace(".", ",")}%` : "-");
const angka = (n: number, d = 1) => n.toFixed(d).replace(".", ",");

export default async function MonitoringSeoPage({ searchParams }: { searchParams: Promise<{ pesan?: string; periode?: string }> }) {
  const sp = await searchParams;
  const [catatan, cakupan] = await Promise.all([
    query<Catatan>("SELECT * FROM catatan_seo ORDER BY periode_mulai, id_catatan"),
    queryOne<{ produk: number; seo: number; publik: number }>(
      `SELECT (SELECT COUNT(*) FROM produk) AS produk,
              (SELECT COUNT(*) FROM konten_seo WHERE id_produk IS NOT NULL) AS seo,
              (SELECT COUNT(*) FROM konten_seo WHERE status = 'publikasi') AS publik`,
    ),
  ]);

  const agregat = (fase: "sebelum" | "sesudah") => {
    const rows = catatan.filter((c) => c.fase === fase);
    if (!rows.length) return null;
    const imp = rows.reduce((s, r) => s + r.impressions, 0);
    const clk = rows.reduce((s, r) => s + r.clicks, 0);
    // Posisi rata-rata tertimbang impressions (pendekatan; nilai resmi ada di Search Console).
    const pos = imp > 0 ? rows.reduce((s, r) => s + r.average_position * r.impressions, 0) / imp : rows.reduce((s, r) => s + r.average_position, 0) / rows.length;
    return { imp, clk, pos, n: rows.length };
  };
  const sebelum = agregat("sebelum");
  const sesudah = agregat("sesudah");
  const persenCakupan = cakupan?.produk ? Math.round((cakupan.seo / cakupan.produk) * 100) : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h-page">Monitoring &amp; evaluasi SEO</h1>
        <p className="mt-1 text-sm text-stone-500">
          Pengujian SEO dilakukan dengan membandingkan data Google Search Console sebelum dan sesudah penerapan SEO On-Page.
        </p>
      </div>
      <FlashMessage pesan={sp.pesan} />

      <div className="mb-6 space-y-3">
        <Suspense fallback={null}>
          <KoneksiAkunGoogle />
        </Suspense>
        <Suspense fallback={null}>
          <RekapDrive />
        </Suspense>
      </div>

      <Suspense key={sp.periode ?? "28h"} fallback={<DataGoogleMemuat />}>
        <DataGoogleLengkap
          periode={sp.periode}
          basePath="/superadmin/monitoring-seo"
          slotSimpan={(d) =>
            d.gsc.status === "ok" && !d.periode.belumMulai ? (
              <form action={simpanCatatanDariGoogle} className="flex flex-wrap items-end gap-3 rounded-xl bg-kayu-50/70 p-4 ring-1 ring-kayu-100">
                <input type="hidden" name="periode" value={d.periode.kunci} />
                <div>
                  <label htmlFor="fase-google" className="label">Simpan angka Search Console periode ini sebagai</label>
                  <select id="fase-google" name="fase" className="input" defaultValue={d.periode.kunci === "sesudah" ? "sesudah" : "sebelum"}>
                    <option value="sebelum">Sebelum optimasi SEO On-Page</option>
                    <option value="sesudah">Sesudah optimasi SEO On-Page</option>
                  </select>
                </div>
                <ConfirmButton
                  message={`Simpan ${d.gsc.data.tayangan} tayangan dan ${d.gsc.data.klik} klik (${d.periode.dari} s/d ${d.periode.sampai}) ke catatan?`}
                  labelYa="Ya, simpan"
                  nada="sukses"
                  className="btn-dark"
                >
                  Simpan ke catatan
                </ConfirmButton>
              </form>
            ) : null
          }
        />
      </Suspense>

      <div className="mt-6">
        <Suspense fallback={<DataGoogleMemuat />}>
          <CatatanHarian
            hrefCsv="/superadmin/monitoring-seo/harian-csv"
            hrefPdf="/superadmin/monitoring-seo/rekap-pdf"
            aksiAmbil={
              <form action={ambilCatatanHarianSekarang}>
                <SubmitButton className="btn-dark btn-sm">Ambil sekarang</SubmitButton>
              </form>
            }
          />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Suspense fallback={<StatusGoogleMemuat />}>
          <StatusGoogle bisaUbah />
        </Suspense>

        <div className="space-y-6">
          <section className="card-pad text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="h-section">Cakupan konten SEO</h2>
              <span className="font-semibold tabular-nums text-kayu-950">{persenCakupan}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-kayu-100" aria-hidden>
              <div className="h-full rounded-full bg-madu-500" style={{ width: `${persenCakupan}%` }} />
            </div>
            <p className="mt-3">{cakupan?.seo ?? 0} dari {cakupan?.produk ?? 0} produk memiliki konten SEO.</p>
            <p className="text-stone-600">{cakupan?.publik ?? 0} konten berstatus publikasi.</p>
            <Link href="/admin/seo" className="link mt-2 inline-flex items-center gap-1">Kelola konten SEO <Icon name="panah" className="h-4 w-4" aria-hidden /></Link>
          </section>

          <section className="card overflow-hidden">
            <h2 className="h-section px-4 pt-5 pb-3">Sebelum vs sesudah optimasi</h2>
            <table className="table">
              <thead><tr><th>Indikator</th><th className="text-right">Sebelum</th><th className="text-right">Sesudah</th></tr></thead>
              <tbody>
                <tr><td>Tayangan</td><td className="text-right">{sebelum?.imp ?? "-"}</td><td className="text-right">{sesudah?.imp ?? "-"}</td></tr>
                <tr><td>Klik</td><td className="text-right">{sebelum?.clk ?? "-"}</td><td className="text-right">{sesudah?.clk ?? "-"}</td></tr>
                <tr><td>CTR</td><td className="text-right">{sebelum ? ctr(sebelum.clk, sebelum.imp) : "-"}</td><td className="text-right">{sesudah ? ctr(sesudah.clk, sesudah.imp) : "-"}</td></tr>
                <tr><td>Posisi rata-rata</td><td className="text-right">{sebelum ? angka(sebelum.pos) : "-"}</td><td className="text-right">{sesudah ? angka(sesudah.pos) : "-"}</td></tr>
              </tbody>
            </table>
          </section>
        </div>
      </div>

      <section className="card-pad">
        <h2 className="h-section">Catat data Search Console secara manual</h2>
        <p className="mt-1 max-w-3xl text-sm text-stone-600">
          Dipakai bila ingin mencatat periode lain atau data Google belum terhubung. Salin angkanya dari menu Performa di Search Console.
        </p>
        <ActionForm action={simpanCatatanSeo} className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-6">
          <div className="col-span-2">
            <label htmlFor="fase" className="label">Fase *</label>
            <select id="fase" name="fase" className="input" defaultValue="sesudah">
              <option value="sebelum">Sebelum optimasi SEO On-Page</option>
              <option value="sesudah">Sesudah optimasi SEO On-Page</option>
            </select>
            <FieldError name="fase" />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="periode_mulai" className="label">Dari *</label>
            <PilihTanggal id="periode_mulai" name="periode_mulai" required />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="periode_selesai" className="label">Sampai *</label>
            <PilihTanggal id="periode_selesai" name="periode_selesai" required />
            <FieldError name="periode_selesai" />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="impressions" className="label">Total tayangan (impressions) *</label>
            <input id="impressions" name="impressions" inputMode="numeric" required className="input" />
            <FieldError name="impressions" />
          </div>
          <div className="lg:col-span-2">
            <label htmlFor="clicks" className="label">Total klik (clicks) *</label>
            <input id="clicks" name="clicks" inputMode="numeric" required className="input" />
            <FieldError name="clicks" />
          </div>
          <div className="col-span-2">
            <label htmlFor="average_position" className="label">Posisi rata-rata (average position) *</label>
            <input id="average_position" name="average_position" inputMode="decimal" placeholder="mis. 3,3" required className="input" />
            <FieldError name="average_position" />
          </div>
          <div className="col-span-2 lg:col-span-6">
            <label htmlFor="catatan" className="label">Catatan</label>
            <textarea id="catatan" name="catatan" rows={2} placeholder="mis. kueri utama, halaman yang dioptimasi" className="input" />
          </div>
          <div className="col-span-2 flex justify-end lg:col-span-6">
            <SubmitButton className="btn-dark">Simpan catatan</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <section>
        <h2 className="h-section">Catatan per periode</h2>
        <div className="table-wrap mt-3 bg-white">
          <table className="table tabel-hp">
            <thead><tr><th>Fase</th><th>Periode</th><th className="text-right">Tayangan</th><th className="text-right">Klik</th><th className="text-right">CTR</th><th className="text-right">Posisi</th><th>Catatan</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {catatan.length === 0 && <tr><td colSpan={8} className="penuh text-stone-500">Belum ada catatan. Isi formulir di atas untuk mulai membandingkan.</td></tr>}
              {catatan.map((c) => (
                <tr key={c.id_catatan}>
                  <td className="penuh font-semibold capitalize">{c.fase}</td>
                  <td className="penuh">{formatTanggal(c.periode_mulai)} – {formatTanggal(c.periode_selesai)}</td>
                  <td data-label="Tayangan" className="text-right">{c.impressions}</td>
                  <td data-label="Klik" className="ujung text-right">{c.clicks}</td>
                  <td data-label="CTR" className="text-right">{ctr(c.clicks, c.impressions)}</td>
                  <td data-label="Posisi" className="ujung text-right">{angka(c.average_position)}</td>
                  <td className="penuh max-w-48 text-xs">{c.catatan}</td>
                  <td className="penuh">
                    <form action={hapusCatatanSeo} className="flex justify-end">
                      <input type="hidden" name="id_catatan" value={c.id_catatan} />
                      <ConfirmButton message="Hapus catatan ini?" labelYa="Ya, hapus">Hapus</ConfirmButton>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="hint">Posisi rata-rata gabungan beberapa periode ditimbang dengan jumlah tayangan. Untuk laporan, gunakan juga tangkapan layar Search Console.</p>
      </section>
    </div>
  );
}
