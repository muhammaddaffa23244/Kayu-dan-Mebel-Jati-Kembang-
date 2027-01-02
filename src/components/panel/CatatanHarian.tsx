import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { bacaCatatanHarian } from "@/lib/catatan-harian";
import { PENELITIAN, ringkasFase, type BarisHarian, type RingkasFase } from "@/lib/google-inti";
import { AlurBelanja, tahapTerjauh } from "./AlurBelanja";
import { FilterHarian } from "./FilterHarian";
import { GrafikCatatanHarian } from "./GrafikCatatanHarian";

/*
 * [TAMBAHAN] Catatan harian otomatis (Search Console + Analytics) untuk dokumentasi pengujian SEO.
 * Diisi jadwal Vercel setiap jam (24 jam sehari); Superadmin juga bisa mengambil ulang kapan saja.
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
  { label: "Masuk keranjang per hari", ambil: perHari((r) => r.event.add_to_cart), tampil: desimal },
  { label: "Mulai checkout per hari", ambil: perHari((r) => r.event.begin_checkout), tampil: desimal },
  { label: "Pembelian (jumlah)", ambil: (r) => r.event.purchase, tampil: bil },
  { label: "Pembelian per 100 kunjungan", ambil: (r) => (r.sesi > 0 ? (r.event.purchase / r.sesi) * 100 : 0), tampil: desimal, adaNilai: (r) => r.sesi > 0 },
];

function Perubahan({ a, b, turunLebihBaik, ada }: { a: number; b: number; turunLebihBaik?: boolean; ada: boolean }) {
  if (!ada) return <span className="text-stone-500">-</span>;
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

const lamaPeriode = (p: { dari: string; sampai: string }) => Math.round((Date.parse(p.sampai) - Date.parse(p.dari)) / 86_400_000) + 1;
const HARI_SEBELUM = lamaPeriode(PENELITIAN.sebelum);
const HARI_SESUDAH = lamaPeriode(PENELITIAN.sesudah);

function Banding({ baris }: { baris: BarisHarian[] }) {
  const s = ringkasFase(baris, "sebelum");
  const t = ringkasFase(baris, "sesudah");
  const isi = BANDING.map((x) => {
    const adaS = s.hari > 0 && (x.adaNilai?.(s) ?? true);
    const adaT = t.hari > 0 && (x.adaNilai?.(t) ?? true);
    return { x, adaS, adaT };
  });
  return (
    <>
    {/* HP: satu kartu kecil per indikator, agar nama indikator tidak terpotong per kata */}
    <ul className="divide-y divide-kayu-100 overflow-hidden rounded-xl ring-1 ring-kayu-100 sm:hidden">
      <li className="grid grid-cols-3 gap-2 bg-kayu-50/80 px-3 py-2 text-[11px] font-medium text-stone-600">
        <span>Sebelum <span className="font-normal text-stone-500">{s.hari}/{HARI_SEBELUM} hari</span></span>
        <span>Sesudah <span className="font-normal text-stone-500">{t.hari}/{HARI_SESUDAH} hari</span></span>
        <span className="text-right">Perubahan</span>
      </li>
      {isi.map(({ x, adaS, adaT }) => (
        <li key={x.label} className="px-3 py-2.5">
          <p className="text-sm text-kayu-950">{x.label}</p>
          <div className="mt-1 grid grid-cols-3 gap-2 text-sm tabular-nums">
            <span className="text-stone-700">{adaS ? x.tampil(x.ambil(s)) : "-"}</span>
            <span className="text-stone-700">{adaT ? x.tampil(x.ambil(t)) : "-"}</span>
            <span className="text-right"><Perubahan a={x.ambil(s)} b={x.ambil(t)} turunLebihBaik={x.turunLebihBaik} ada={adaS && adaT} /></span>
          </div>
        </li>
      ))}
    </ul>
    <div className="table-wrap hidden sm:block">
      <table className="table">
        <thead>
          <tr>
            <th>Indikator</th>
            <th className="text-right">Sebelum SEO <span className="block text-[11px] font-normal text-stone-500">{s.hari}/{HARI_SEBELUM} hari</span></th>
            <th className="text-right">Sesudah SEO <span className="block text-[11px] font-normal text-stone-500">{t.hari}/{HARI_SESUDAH} hari</span></th>
            <th className="text-right">Perubahan</th>
          </tr>
        </thead>
        <tbody>
          {isi.map(({ x, adaS, adaT }) => {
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
    </>
  );
}

export async function CatatanHarian({ aksiAmbil, hrefCsv, hrefPdf }: { aksiAmbil?: React.ReactNode; hrefCsv?: string; hrefPdf?: string }) {
  const { baris, terakhir } = await bacaCatatanHarian();
  return (
    <section aria-labelledby="judul-catatan-harian" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-kayu-100 p-5 md:p-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="kpi-ikon"><Icon name="kalender" className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 id="judul-catatan-harian" className="h-section">Catatan harian otomatis</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Dicatat otomatis dari Search Console dan Analytics setiap jam. Satu baris berisi satu hari penuh (00.00 sampai 23.59 WIB), untuk 28 Desember 2026 sampai 27 Januari 2027.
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
            Belum ada hari yang tercatat. Hari pertama (28 Des) tercatat otomatis pada pengambilan berikutnya, paling lambat satu jam lagi, selama akun Google terhubung.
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
          {baris.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
              <AlurBelanja data={ringkasFase(baris, "sebelum")} judul="Alur belanja, total sebelum SEO" />
              <AlurBelanja data={ringkasFase(baris, "sesudah")} judul="Alur belanja, total sesudah SEO" />
            </div>
          )}
        </div>
        {baris.length > 0 && <FilterHarian baris={baris} hrefPdf={hrefPdf} />}
      </div>
    </section>
  );
}

const tglHari = (t: string) =>
  new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * [TAMBAHAN] Ringkasan untuk dashboard Admin & Superadmin: hari terakhir yang sudah tercatat utuh (00.00 sampai 23.59 WIB),
 * angka Search Console dan Analytics-nya, serta sampai tahap mana pengunjung memakai website.
 */
export async function CatatanHarianRingkas({ hrefLengkap }: { hrefLengkap: string }) {
  const { baris } = await bacaCatatanHarian();
  const hari = baris.at(-1);
  const sebelum = baris.at(-2);
  return (
    <section aria-labelledby="judul-harian-ringkas" className="card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-kayu-100 p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="kpi-ikon"><Icon name="kalender" className="h-5 w-5" /></span>
          <div className="min-w-0">
            <h2 id="judul-harian-ringkas" className="h-section">Catatan harian pengujian SEO</h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {hari
                ? `${tglHari(hari.tanggal)}, ${hari.fase === "sebelum" ? "periode sebelum SEO" : "periode sesudah SEO"}. ${hari.final ? "Data final." : "Search Console masih bisa bertambah sampai sekitar 3 hari."}`
                : "Diperbarui otomatis setiap jam. Hari pertama (28 Desember 2026) muncul setelah pengambilan berikutnya."}
            </p>
          </div>
        </div>
        <Link href={`${hrefLengkap}#judul-catatan-harian`} className="btn-outline btn-sm">
          Lihat semua hari <Icon name="panah" className="h-4 w-4" />
        </Link>
      </div>
      {hari ? (
        <div className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="space-y-3">
            <dl className="grid grid-cols-2 gap-2">
              {[
                { label: "Tayangan di Google", nilai: hari.tayangan, lalu: sebelum?.tayangan },
                { label: "Klik dari Google", nilai: hari.klik, lalu: sebelum?.klik },
                { label: "Kunjungan", nilai: hari.sesi, lalu: sebelum?.sesi },
                { label: "Pengguna", nilai: hari.pengguna, lalu: sebelum?.pengguna },
              ].map((a) => (
                <div key={a.label} className="rounded-xl bg-kayu-50/70 p-3 ring-1 ring-kayu-100">
                  <dt className="text-xs text-stone-600">{a.label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums text-kayu-950">{bil(a.nilai)}</dd>
                  <dd className="text-[11px] text-stone-500">
                    {a.lalu === undefined ? "hari pertama tercatat" : a.nilai === a.lalu ? "sama dengan hari sebelumnya" : `${a.nilai > a.lalu ? "naik" : "turun"} dari ${bil(a.lalu)} hari sebelumnya`}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="rounded-xl bg-white px-3 py-2.5 text-sm text-stone-700 ring-1 ring-kayu-100">
              Tahap terjauh yang dicapai pengunjung: <strong className="text-kayu-950">{tahapTerjauh(hari)}</strong>.
              {hari.sesi > 0 && <> Rata-rata {lama(hari.durasi / hari.sesi)} per kunjungan.</>}
            </p>
          </div>
          <AlurBelanja data={hari} />
        </div>
      ) : (
        <p className="m-5 rounded-xl bg-kayu-50 px-4 py-3 text-sm text-stone-700 ring-1 ring-kayu-100">
          Belum ada hari yang tercatat. Selama akun Google terhubung, setiap hari yang sudah lewat masuk otomatis ke sini.
        </p>
      )}
    </section>
  );
}
