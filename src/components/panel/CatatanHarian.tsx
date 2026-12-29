import { Icon } from "@/components/ui/Icon";
import { bacaCatatanHarian } from "@/lib/catatan-harian";
import { ringkasFase, type BarisHarian, type RingkasFase } from "@/lib/google-inti";
import { FilterHarian } from "./FilterHarian";
import { GrafikCatatanHarian } from "./GrafikCatatanHarian";

/*
 * [TAMBAHAN] Catatan harian otomatis (Search Console + Analytics) untuk dokumentasi pengujian SEO.
 * Diisi jadwal Vercel setiap hari pukul 09.00 WIB; Superadmin juga bisa mengambil ulang kapan saja.
 */

const bil = (n: number) => n.toLocaleString("id-ID");
const desimal = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Detik menjadi "1 mnt 05 dtk" (lama kunjungan). */
const lama = (detik: number) => {
  const d = Math.round(detik);
  return d >= 60 ? `${Math.floor(d / 60)} mnt ${String(d % 60).padStart(2, "0")} dtk` : `${d} dtk`;
};
const waktu = (d: Date) =>
  d.toLocaleString("id-ID", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

type BarisBanding = { label: string; ambil: (r: RingkasFase) => number; tampil: (n: number) => string; turunLebihBaik?: boolean; adaNilai?: (r: RingkasFase) => boolean };
// Angka hitungan dibandingkan sebagai rata-rata per hari, karena jumlah hari tercatat tiap periode bisa belum sama.
const perHari = (f: (r: RingkasFase) => number) => (r: RingkasFase) => (r.hari > 0 ? f(r) / r.hari : 0);
const BANDING: BarisBanding[] = [
  { label: "Tayangan per hari", ambil: perHari((r) => r.tayangan), tampil: desimal },
  { label: "Klik per hari", ambil: perHari((r) => r.klik), tampil: desimal },
  { label: "CTR", ambil: (r) => r.ctr * 100, tampil: (n) => `${desimal(n)}%`, adaNilai: (r) => r.tayangan > 0 },
  { label: "Posisi rata-rata", ambil: (r) => r.posisi, tampil: desimal, turunLebihBaik: true, adaNilai: (r) => r.tayangan > 0 },
  { label: "Sesi dari Google per hari", ambil: perHari((r) => r.sesiOrganik), tampil: desimal },
  { label: "Pengguna per hari", ambil: perHari((r) => r.pengguna), tampil: desimal },
  { label: "Halaman dibuka per hari", ambil: perHari((r) => r.event.page_view), tampil: desimal },
  { label: "Lama kunjungan rata-rata", ambil: (r) => (r.sesi > 0 ? r.durasi / r.sesi : 0), tampil: lama, adaNilai: (r) => r.sesi > 0 },
  { label: "Sesi aktif (bukan langsung keluar)", ambil: (r) => (r.sesi > 0 ? (r.sesiAktif / r.sesi) * 100 : 0), tampil: (n) => `${desimal(n)}%`, adaNilai: (r) => r.sesi > 0 },
  { label: "Produk dilihat per hari", ambil: perHari((r) => r.event.view_item), tampil: desimal },
  { label: "Pembelian (jumlah)", ambil: (r) => r.event.purchase, tampil: bil },
];

function Perubahan({ a, b, turunLebihBaik, ada }: { a: number; b: number; turunLebihBaik?: boolean; ada: boolean }) {
  if (!ada) return <span className="text-stone-400">-</span>;
  const selisih = b - a;
  if (selisih === 0) return <span className="text-stone-500">tetap</span>;
  const membaik = turunLebihBaik ? selisih < 0 : selisih > 0;
  const teks = a !== 0 ? `${selisih > 0 ? "+" : ""}${desimal((selisih / Math.abs(a)) * 100)}%` : "naik dari 0";
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${membaik ? "text-green-700" : "text-red-700"}`}>
      <Icon name={membaik ? "centang" : "peringatan"} className="h-3.5 w-3.5" />
      {teks}
    </span>
  );
}

function Banding({ baris }: { baris: BarisHarian[] }) {
  const s = ringkasFase(baris, "sebelum");
  const t = ringkasFase(baris, "sesudah");
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Indikator</th>
            <th className="text-right">Sebelum SEO <span className="block text-[11px] font-normal text-stone-500">{s.hari}/14 hari</span></th>
            <th className="text-right">Sesudah SEO <span className="block text-[11px] font-normal text-stone-500">{t.hari}/14 hari</span></th>
            <th className="text-right">Perubahan</th>
          </tr>
        </thead>
        <tbody>
          {BANDING.map((x) => {
            const adaS = s.hari > 0 && (x.adaNilai?.(s) ?? true);
            const adaT = t.hari > 0 && (x.adaNilai?.(t) ?? true);
            return (
              <tr key={x.label}>
                <td>{x.label}</td>
                <td className="text-right tabular-nums">{adaS ? x.tampil(x.ambil(s)) : "-"}</td>
                <td className="text-right tabular-nums">{adaT ? x.tampil(x.ambil(t)) : "-"}</td>
                <td className="text-right tabular-nums">
                  <Perubahan a={x.ambil(s)} b={x.ambil(t)} turunLebihBaik={x.turunLebihBaik} ada={adaS && adaT} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export async function CatatanHarian({ aksiAmbil, hrefCsv }: { aksiAmbil?: React.ReactNode; hrefCsv?: string }) {
  const { baris, terakhir } = await bacaCatatanHarian();
  return (
    <section aria-labelledby="judul-catatan-harian" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-kayu-100 p-5 md:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="kpi-ikon"><Icon name="kalender" className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 id="judul-catatan-harian" className="h-section">Catatan harian otomatis</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Dicatat dari Search Console dan Analytics setiap hari pukul 09.00 WIB, untuk 29 Desember 2026 sampai 25 Januari 2027.
              {terakhir && <> Terakhir diambil {waktu(terakhir)}.</>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hrefCsv && baris.length > 0 && (
            <a href={hrefCsv} className="btn-outline btn-sm" download>
              Unduh CSV
            </a>
          )}
          {aksiAmbil}
        </div>
      </div>

      <div className="space-y-6 p-5 md:p-6">
        {baris.length === 0 && (
          <p className="rounded-xl bg-kayu-50 px-4 py-3 text-sm text-stone-700 ring-1 ring-kayu-100">
            Belum ada hari yang tercatat. Hari pertama (29 Des) tercatat otomatis pada 30 Des pukul 09.00 WIB, selama akun Google terhubung.
            Tanggal yang terlewat akan diisi otomatis.
          </p>
        )}
        <GrafikCatatanHarian baris={baris} />
        <div>
          <h3 className="text-sm font-semibold text-kayu-900">Sebelum vs sesudah (otomatis)</h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Rata-rata per hari dari hari yang sudah tercatat, agar adil walau jumlah harinya belum sama. Posisi ditimbang dengan tayangan;
            angka posisi yang turun berarti halaman naik di hasil Google. Angka tiap hari ada di bagian Lihat per hari dan di CSV.
          </p>
          <div className="mt-2"><Banding baris={baris} /></div>
        </div>
        {baris.length > 0 && <FilterHarian baris={baris} />}
      </div>
    </section>
  );
}
