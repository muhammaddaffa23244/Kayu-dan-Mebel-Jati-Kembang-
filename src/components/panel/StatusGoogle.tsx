import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { ingat } from "@/lib/ingatan";
import { cekKoneksiGoogle, tautanGoogle } from "@/lib/status-google";

const GAYA = {
  ok: { ikon: "centang", warna: "bg-green-600 text-white", label: "Terhubung" },
  perlu: { ikon: "jam", warna: "bg-madu-100 text-kayu-800 ring-1 ring-madu-300", label: "Perlu diisi" },
  gagal: { ikon: "tutup", warna: "bg-red-100 text-red-700 ring-1 ring-red-200", label: "Bermasalah" },
} as const;

/** [TAMBAHAN] Status koneksi Google Search Console & GA4 (dipakai Superadmin dan Admin). */
export async function StatusGoogle({ ringkas = false, bisaUbah = false }: { ringkas?: boolean; bisaUbah?: boolean }) {
  // Pemeriksaan ini membuka beranda, sitemap, dan robots.txt website sendiri; cukup diulang tiap 10 menit.
  const { base, item } = await ingat("status-google", 600, cekKoneksiGoogle);
  const t = tautanGoogle(base);
  const tampil = ringkas ? item.filter((i) => i.kunci === "gsc" || i.kunci === "ga4" || i.kunci === "sitemap") : item;
  // Hitungan mengikuti baris yang ditampilkan.
  const siap = tampil.filter((i) => i.nada === "ok").length;
  const persen = Math.round((siap / tampil.length) * 100);

  return (
    <section className="card overflow-hidden" aria-labelledby="judul-status-google">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kayu-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="kpi-ikon"><Icon name="grafik" className="h-[18px] w-[18px]" aria-hidden /></span>
          <div>
            <h2 id="judul-status-google" className="h-section">Koneksi Google</h2>
            <p className="text-xs text-stone-500">Search Console &amp; Analytics, diperiksa langsung dari halaman website.</p>
          </div>
        </div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${siap === tampil.length ? "bg-green-100 text-green-800" : "bg-madu-100 text-kayu-800"}`}>
          {siap}/{tampil.length} siap
        </span>
      </div>
      <div className="h-1 bg-kayu-50" aria-hidden>
        <div className={`h-full ${siap === tampil.length ? "bg-green-600" : "bg-madu-500"}`} style={{ width: `${persen}%` }} />
      </div>
      <ul className="divide-y divide-kayu-100">
        {tampil.map((i) => {
          const g = GAYA[i.nada];
          return (
            <li key={i.kunci} className="flex flex-wrap items-start gap-3 px-5 py-3.5 text-sm" data-status-google={i.kunci} data-nada={i.nada}>
              <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${g.warna}`} aria-hidden>
                <Icon name={g.ikon} className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold text-kayu-950">
                  {i.judul} <span className="sr-only">: {g.label}</span>
                </p>
                <p className="text-xs break-words text-stone-600">{i.ket}</p>
              </div>
              {i.tautan && (
                <a href={i.tautan.href} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm ml-9 sm:ml-0">
                  {i.tautan.label} <Icon name="tautanLuar" className="h-3.5 w-3.5" aria-hidden />
                </a>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-kayu-100 bg-kayu-50/50 px-5 py-3 text-xs">
        <span className="text-stone-500">Uji SEO:</span>
        <a href={t.pageSpeed} target="_blank" rel="noopener noreferrer" className="link pointer-coarse:inline-block pointer-coarse:py-2">PageSpeed Insights</a>
        <a href={t.richResults} target="_blank" rel="noopener noreferrer" className="link pointer-coarse:inline-block pointer-coarse:py-2">Rich Results Test</a>
        {bisaUbah ? (
          <Link href="/superadmin/pengaturan#integrasi-google" className="link ml-auto">Ubah kode Google</Link>
        ) : (
          <span className="ml-auto text-stone-500">Kode Google diatur oleh owner.</span>
        )}
      </div>
    </section>
  );
}

export function StatusGoogleMemuat() {
  return (
    <div className="card animate-pulse p-5" aria-busy="true" aria-label="Memeriksa koneksi Google">
      <div className="h-5 w-40 rounded bg-kayu-100" />
      <div className="mt-4 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-10 rounded-lg bg-kayu-50" />
        ))}
      </div>
    </div>
  );
}
