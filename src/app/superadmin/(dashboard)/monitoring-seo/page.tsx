import Link from "next/link";
import { hapusCatatanSeo, simpanCatatanSeo } from "@/actions/superadmin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FlashMessage, Notice } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { getPengaturan } from "@/lib/data";
import { formatTanggal } from "@/lib/format";
import { siteUrl } from "@/lib/seo";

/*
 * Monitoring & evaluasi SEO (Use Case Superadmin "Monitoring & Evaluasi SEO (GSC & Analytics)",
 * Subbab 3.8.2, Tabel 3.9). Data impressions, clicks, dan average position disalin MANUAL
 * dari laporan Performa Google Search Console; CTR dihitung = clicks / impressions × 100%.
 * Website tidak membuat atau memperkirakan angka sendiri.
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

export default async function MonitoringSeoPage({ searchParams }: { searchParams: Promise<{ pesan?: string }> }) {
  const sp = await searchParams;
  const [catatan, pengaturan, cakupan] = await Promise.all([
    query<Catatan>("SELECT * FROM catatan_seo ORDER BY periode_mulai, id_catatan"),
    getPengaturan(),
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

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h-page">Monitoring &amp; evaluasi SEO</h1>
        <p className="mt-1 text-sm text-stone-500">
          Pengujian SEO dilakukan dengan membandingkan data Google Search Console sebelum dan sesudah penerapan SEO On-Page.
        </p>
      </div>
      <FlashMessage pesan={sp.pesan} />

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card-pad text-sm">
          <h2 className="h-section">Google Search Console</h2>
          <p className="mt-1">{pengaturan.google_site_verification ? "Kode verifikasi terpasang." : "Kode verifikasi belum diisi."}</p>
          <p className="mt-1 text-stone-600">Sitemap untuk dikirim: <code className="break-all">{siteUrl()}/sitemap.xml</code></p>
          <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="link mt-2 inline-block">Buka Search Console ↗</a>
        </div>
        <div className="card-pad text-sm">
          <h2 className="h-section">Google Analytics 4</h2>
          <p className="mt-1">{pengaturan.ga_measurement_id ? `Aktif (${pengaturan.ga_measurement_id}).` : "Measurement ID belum diisi."}</p>
          <p className="mt-1 text-stone-600">Event konversi: add_to_cart, begin_checkout, purchase.</p>
          <a href="https://analytics.google.com/" target="_blank" rel="noopener noreferrer" className="link mt-2 inline-block">Buka Google Analytics ↗</a>
        </div>
        <div className="card-pad text-sm">
          <h2 className="h-section">Cakupan konten SEO</h2>
          <p className="mt-1">{cakupan?.seo ?? 0} dari {cakupan?.produk ?? 0} produk memiliki konten SEO.</p>
          <p className="text-stone-600">{cakupan?.publik ?? 0} konten berstatus publikasi.</p>
          <Link href="/admin/seo" className="link mt-2 inline-block">Kelola konten SEO →</Link>
        </div>
      </section>
      {!pengaturan.google_site_verification && (
        <Notice tone="peringatan">
          Isi kode verifikasi Search Console dan Measurement ID GA4 di <Link href="/superadmin/pengaturan" className="underline">Pengaturan website</Link> setelah website dipublikasikan pada domain aktual.
        </Notice>
      )}

      <section>
        <h2 className="h-section">Perbandingan sebelum vs sesudah optimasi</h2>
        <div className="table-wrap mt-3 bg-white">
          <table className="table">
            <thead><tr><th>Indikator</th><th className="text-right">Sebelum</th><th className="text-right">Sesudah</th></tr></thead>
            <tbody>
              <tr><td>Impressions</td><td className="text-right">{sebelum?.imp ?? "-"}</td><td className="text-right">{sesudah?.imp ?? "-"}</td></tr>
              <tr><td>Clicks</td><td className="text-right">{sebelum?.clk ?? "-"}</td><td className="text-right">{sesudah?.clk ?? "-"}</td></tr>
              <tr><td>CTR</td><td className="text-right">{sebelum ? ctr(sebelum.clk, sebelum.imp) : "-"}</td><td className="text-right">{sesudah ? ctr(sesudah.clk, sesudah.imp) : "-"}</td></tr>
              <tr><td>Average position</td><td className="text-right">{sebelum ? angka(sebelum.pos) : "-"}</td><td className="text-right">{sesudah ? angka(sesudah.pos) : "-"}</td></tr>
            </tbody>
          </table>
        </div>
        <p className="hint">Posisi rata-rata gabungan beberapa periode ditimbang dengan impressions. Untuk laporan, gunakan juga tangkapan layar Search Console.</p>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <h2 className="h-section">Catatan per periode</h2>
          <div className="table-wrap mt-3 bg-white">
            <table className="table">
              <thead><tr><th>Fase</th><th>Periode</th><th className="text-right">Impr.</th><th className="text-right">Clicks</th><th className="text-right">CTR</th><th className="text-right">Posisi</th><th>Catatan</th><th /></tr></thead>
              <tbody>
                {catatan.length === 0 && <tr><td colSpan={8} className="text-stone-500">Belum ada data. Salin angka dari laporan Performa Search Console.</td></tr>}
                {catatan.map((c) => (
                  <tr key={c.id_catatan}>
                    <td className="capitalize">{c.fase}</td>
                    <td className="whitespace-nowrap">{formatTanggal(c.periode_mulai)} – {formatTanggal(c.periode_selesai)}</td>
                    <td className="text-right">{c.impressions}</td>
                    <td className="text-right">{c.clicks}</td>
                    <td className="text-right">{ctr(c.clicks, c.impressions)}</td>
                    <td className="text-right">{angka(c.average_position)}</td>
                    <td className="max-w-48 text-xs">{c.catatan}</td>
                    <td>
                      <form action={hapusCatatanSeo}>
                        <input type="hidden" name="id_catatan" value={c.id_catatan} />
                        <ConfirmButton message="Hapus catatan ini?" labelYa="Ya, hapus">Hapus</ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card-pad h-fit">
          <h2 className="h-section mb-3">Catat data Search Console</h2>
          <ActionForm action={simpanCatatanSeo} className="space-y-3">
            <div>
              <label htmlFor="fase" className="label">Fase *</label>
              <select id="fase" name="fase" className="input" defaultValue="sesudah">
                <option value="sebelum">Sebelum optimasi SEO On-Page</option>
                <option value="sesudah">Sesudah optimasi SEO On-Page</option>
              </select>
              <FieldError name="fase" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="periode_mulai" className="label">Dari *</label>
                <input id="periode_mulai" name="periode_mulai" type="date" required className="input" />
              </div>
              <div>
                <label htmlFor="periode_selesai" className="label">Sampai *</label>
                <input id="periode_selesai" name="periode_selesai" type="date" required className="input" />
                <FieldError name="periode_selesai" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="impressions" className="label">Impressions *</label>
                <input id="impressions" name="impressions" inputMode="numeric" required className="input" />
                <FieldError name="impressions" />
              </div>
              <div>
                <label htmlFor="clicks" className="label">Clicks *</label>
                <input id="clicks" name="clicks" inputMode="numeric" required className="input" />
                <FieldError name="clicks" />
              </div>
            </div>
            <div>
              <label htmlFor="average_position" className="label">Average position *</label>
              <input id="average_position" name="average_position" inputMode="decimal" placeholder="mis. 3,3" required className="input" />
              <FieldError name="average_position" />
            </div>
            <div>
              <label htmlFor="catatan" className="label">Catatan</label>
              <textarea id="catatan" name="catatan" rows={2} placeholder="mis. kueri utama, halaman yang dioptimasi" className="input" />
            </div>
            <SubmitButton className="btn-dark">Simpan catatan</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
