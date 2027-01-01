import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import { ambilDataGoogle, type DataGoogle, type HasilLayanan } from "@/lib/data-google";
import type { KunciPeriode, RingkasGa4, RingkasGsc } from "@/lib/google-inti";

/*
 * [TAMBAHAN] Angka Google Search Console & Google Analytics 4 di panel Admin/Superadmin.
 * Angka diambil langsung dari API Google (bukan perkiraan website), disimpan paling lama 1 jam.
 */

const PILIHAN: { kunci: KunciPeriode; label: string }[] = [
  { kunci: "7h", label: "7 hari" },
  { kunci: "28h", label: "28 hari" },
  { kunci: "90h", label: "90 hari" },
  { kunci: "sebelum", label: "Periode sebelum SEO" },
  { kunci: "sesudah", label: "Periode sesudah SEO" },
];

const bil = (n: number) => n.toLocaleString("id-ID");
const persen = (r: number) => `${(r * 100).toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const posisi = (p: number, tayangan: number) => (tayangan > 0 ? p.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "-");
const tglPendek = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const tglPanjang = (t: string) => new Date(`${t}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const jalur = (url: string) => {
  try {
    const u = new URL(url);
    return decodeURIComponent(u.pathname) || "/";
  } catch {
    return url;
  }
};

/**
 * Search Console memisahkan alamat dengan dan tanpa www (mis. jatikembang.my.id/ dan www.jatikembang.my.id/),
 * padahal jalurnya sama. Baris berjalur sama digabung: klik & tayangan dijumlah, posisi dirata-rata menurut tayangan.
 */
function gabungPerJalur(baris: RingkasGsc["halaman"]): RingkasGsc["halaman"] {
  const peta = new Map<string, RingkasGsc["halaman"][number]>();
  for (const b of baris) {
    const kunci = jalur(b.kunci);
    const lama = peta.get(kunci);
    if (!lama) {
      peta.set(kunci, { ...b, kunci });
      continue;
    }
    const tayangan = lama.tayangan + b.tayangan;
    const posisiGabung = tayangan > 0 ? (lama.posisi * lama.tayangan + b.posisi * b.tayangan) / tayangan : lama.posisi;
    peta.set(kunci, { kunci, klik: lama.klik + b.klik, tayangan, posisi: posisiGabung });
  }
  return [...peta.values()].sort((a, b) => b.klik - a.klik || b.tayangan - a.tayangan);
}

function Angka({ label, nilai, ket }: { label: string; nilai: string; ket?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-kayu-50/70 px-4 py-3 ring-1 ring-kayu-100">
      <p className="text-xs text-stone-600">{label}</p>
      <p className="mt-0.5 font-display text-2xl font-semibold tabular-nums text-kayu-950">{nilai}</p>
      {ket && <p className="mt-0.5 text-[11px] leading-snug text-stone-500">{ket}</p>}
    </div>
  );
}

function KotakStatus({ hasil, nama }: { hasil: Exclude<HasilLayanan<unknown>, { status: "ok" }>; nama: string }) {
  if (hasil.status === "belum_terhubung") {
    return (
      <p className="flex items-start gap-2 rounded-xl bg-madu-100/60 px-4 py-3 text-sm text-kayu-900 ring-1 ring-madu-300/60">
        <Icon name="kunci" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          <b>{nama} belum terhubung.</b> Superadmin perlu menekan <b>Hubungkan akun Google</b> di menu Monitoring SEO sekali, lalu angka tampil otomatis di sini.
        </span>
      </p>
    );
  }
  return (
    <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200" role="status">
      <Icon name="peringatan" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>
        <b>{nama} gagal dibaca.</b> {hasil.pesan}
      </span>
    </p>
  );
}

function AngkaGsc({ d }: { d: RingkasGsc }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Angka label="Klik dari Google" nilai={bil(d.klik)} />
      <Angka label="Tayangan di hasil pencarian" nilai={bil(d.tayangan)} />
      <Angka label="CTR" nilai={persen(d.ctr)} ket="klik ÷ tayangan" />
      <Angka label="Posisi rata-rata" nilai={posisi(d.posisi, d.tayangan)} ket="makin kecil makin atas" />
    </div>
  );
}

function AngkaGa4({ d }: { d: RingkasGa4 }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Angka label="Pengguna" nilai={bil(d.pengguna)} />
      <Angka label="Sesi kunjungan" nilai={bil(d.sesi)} />
      <Angka label="Sesi dari pencarian Google" nilai={bil(d.sesiOrganik)} ket="Organic Search" />
      <Angka label="Pembelian" nilai={bil(d.event.purchase)} ket="event purchase" />
    </div>
  );
}

/** Kartu ringkas 28 hari untuk dashboard. */
export async function DataGoogleRingkas({ hrefLengkap }: { hrefLengkap: string }) {
  const data = await ambilDataGoogle("28h");
  return (
    <section className="card overflow-hidden" aria-labelledby="judul-data-google">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kayu-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="kpi-ikon"><Icon name="grafik" className="h-[18px] w-[18px]" aria-hidden /></span>
          <div>
            <h2 id="judul-data-google" className="h-section">Pengunjung dari Google</h2>
            <p className="text-xs text-stone-500">
              28 hari terakhir ({tglPendek(data.periode.dari)} – {tglPendek(data.periode.sampai)}), langsung dari Search Console &amp; Analytics
            </p>
          </div>
        </div>
        <Link href={hrefLengkap} className="btn-outline btn-sm">
          Lihat rincian <Icon name="panah" className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
      <div className="space-y-4 p-5">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-kayu-900">Search Console</h3>
          {data.gsc.status === "ok" ? <AngkaGsc d={data.gsc.data} /> : <KotakStatus hasil={data.gsc} nama="Search Console" />}
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-kayu-900">Google Analytics</h3>
          {data.ga4.status === "ok" ? <AngkaGa4 d={data.ga4.data} /> : <KotakStatus hasil={data.ga4} nama="Google Analytics" />}
        </div>
      </div>
    </section>
  );
}

function isiTanggal(d: RingkasGsc, dari: string, sampai: string) {
  const peta = new Map(d.harian.map((h) => [h.tanggal, h]));
  const hasil: { tanggal: string; klik: number; tayangan: number }[] = [];
  for (let t = new Date(`${dari}T00:00:00Z`); t.toISOString().slice(0, 10) <= sampai && hasil.length < 120; t.setUTCDate(t.getUTCDate() + 1)) {
    const k = t.toISOString().slice(0, 10);
    hasil.push(peta.get(k) ?? { tanggal: k, klik: 0, tayangan: 0 });
  }
  return hasil;
}

/** Grafik batang tayangan harian (satu seri); jumlah klik ada di tooltip dan tabel. */
function GrafikHarian({ d, dari, sampai }: { d: RingkasGsc; dari: string; sampai: string }) {
  const hari = isiTanggal(d, dari, sampai);
  const maks = Math.max(0, ...hari.map((h) => h.tayangan));
  const langkah = Math.max(1, Math.ceil(hari.length / 7));
  return (
    <figure>
      <figcaption className="text-sm font-semibold text-kayu-900">Tayangan per hari</figcaption>
      <div className="mt-3 overflow-x-auto overscroll-x-contain pb-1">
        <div className="relative h-40 border-b border-kayu-300" style={{ minWidth: `${hari.length * 8}px` }}>
          {maks === 0 && <p className="absolute inset-x-0 top-1/3 text-center text-sm text-stone-500">Google belum mencatat tayangan pada periode ini.</p>}
          <ol className="flex h-full items-end" aria-label={`Tayangan per hari, ${hari.length} hari`}>
            {hari.map((h, i) => {
              const tinggi = maks > 0 ? (h.tayangan / maks) * 100 : 0;
              return (
                <li
                  key={h.tanggal}
                  tabIndex={0}
                  aria-label={`${tglPanjang(h.tanggal)}: ${bil(h.tayangan)} tayangan, ${bil(h.klik)} klik`}
                  className="group relative flex h-full flex-1 items-end justify-center px-px outline-none"
                >
                  <span aria-hidden className="absolute inset-0 rounded-md transition-colors group-hover:bg-kayu-50 group-focus:bg-kayu-50" />
                  <span
                    aria-hidden
                    className="batang relative w-full max-w-5 rounded-t-[4px] bg-[#a86f1d] transition-colors group-hover:bg-kayu-800 group-focus:bg-kayu-800"
                    style={{ height: `${tinggi}%`, "--i": Math.min(i, 16) } as CSSProperties}
                  />
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute z-10 w-max rounded-lg bg-kayu-950 px-2.5 py-1.5 text-xs text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus:opacity-100"
                    style={{ bottom: `calc(${Math.min(tinggi, 65)}% + 8px)` }}
                  >
                    <span className="block font-semibold">{tglPanjang(h.tanggal)}</span>
                    {bil(h.tayangan)} tayangan • {bil(h.klik)} klik
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <div aria-hidden className="mt-1.5 flex h-4 text-[11px] text-stone-500" style={{ minWidth: `${hari.length * 8}px` }}>
          {hari.map((h, i) => (
            <span key={h.tanggal} className="relative flex-1">
              {(i % langkah === 0 || i === hari.length - 1) && hari.length - 1 - i >= (i === hari.length - 1 ? 0 : langkah / 2) && (
                <span className={`absolute top-0 whitespace-nowrap ${i === 0 ? "left-0" : i === hari.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                  {tglPendek(h.tanggal)}
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer select-none py-1 text-xs font-semibold text-kayu-800 hover:underline pointer-coarse:py-2.5">Lihat sebagai tabel</summary>
        <div className="table-wrap mt-2 max-h-64 overflow-y-auto overscroll-contain">
          <table className="table">
            <thead><tr><th>Tanggal</th><th className="text-right">Tayangan</th><th className="text-right">Klik</th></tr></thead>
            <tbody>
              {hari.map((h) => (
                <tr key={h.tanggal}><td>{tglPanjang(h.tanggal)}</td><td className="text-right tabular-nums">{bil(h.tayangan)}</td><td className="text-right tabular-nums">{bil(h.klik)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function TabelTeratas({ judul, kolom, baris, kosong }: { judul: string; kolom: string; baris: RingkasGsc["kueri"]; kosong: string }) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold text-kayu-900">{judul}</h3>
      <div className="table-wrap mt-2">
        <table className="table">
          <thead><tr><th>{kolom}</th><th className="text-right">Klik</th><th className="text-right">Tayangan</th><th className="text-right">Posisi</th></tr></thead>
          <tbody>
            {baris.length === 0 && <tr><td colSpan={4} className="text-stone-500">{kosong}</td></tr>}
            {baris.map((b) => (
              <tr key={b.kunci}>
                <td className="max-w-56 break-words">{b.kunci}</td>
                <td className="text-right tabular-nums">{bil(b.klik)}</td>
                <td className="text-right tabular-nums">{bil(b.tayangan)}</td>
                <td className="text-right tabular-nums">{posisi(b.posisi, b.tayangan)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const NAMA_EVENT: Record<keyof RingkasGa4["event"], string> = {
  page_view: "Halaman dilihat",
  view_item: "Produk dilihat",
  add_to_cart: "Masuk keranjang",
  begin_checkout: "Mulai checkout",
  purchase: "Pembelian",
};

function DaftarEvent({ d }: { d: RingkasGa4 }) {
  return (
    <ul aria-label="Aktivitas pengunjung" className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-kayu-100 ring-1 ring-kayu-100 sm:grid-cols-5">
      {(Object.keys(NAMA_EVENT) as (keyof RingkasGa4["event"])[]).map((e) => (
        <li key={e} className="bg-white px-4 py-3 last:col-span-2 sm:last:col-span-1">
          <span className="block text-lg font-semibold tabular-nums text-kayu-950">{bil(d.event[e])}</span>
          <span className="block text-xs text-stone-600">{NAMA_EVENT[e]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Panel lengkap: pilihan periode, angka, grafik harian, kueri & halaman teratas, aktivitas GA4. */
export async function DataGoogleLengkap({
  periode,
  basePath,
  slotSimpan,
}: {
  periode?: string;
  basePath: string;
  slotSimpan?: (d: DataGoogle) => ReactNode;
}) {
  const data = await ambilDataGoogle(periode);
  const p = data.periode;
  return (
    <section className="card overflow-hidden" aria-labelledby="judul-google-lengkap">
      <div className="space-y-3 border-b border-kayu-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="kpi-ikon"><Icon name="grafik" className="h-[18px] w-[18px]" aria-hidden /></span>
          <div>
            <h2 id="judul-google-lengkap" className="h-section">Data Google Search Console &amp; Analytics</h2>
            <p className="text-xs text-stone-500">
              {p.label}: {tglPanjang(p.dari)} – {tglPanjang(p.sampai)}
            </p>
          </div>
        </div>
        <nav aria-label="Pilih periode" className="flex flex-wrap gap-2">
          {PILIHAN.map((o) => (
            <Link
              key={o.kunci}
              href={`${basePath}?periode=${o.kunci}`}
              scroll={false}
              aria-current={o.kunci === p.kunci ? "true" : undefined}
              className={`chip ${o.kunci === p.kunci ? "chip-aktif" : ""}`}
            >
              {o.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="space-y-6 p-5">
        {p.belumMulai && (
          <p className="rounded-xl bg-kayu-50 px-4 py-3 text-sm text-kayu-900 ring-1 ring-kayu-100">
            Periode ini belum dimulai. Angka akan muncul mulai {tglPanjang(p.dari)}.
          </p>
        )}

        <div className="space-y-3">
          <h3 className="text-base font-semibold text-kayu-950">Search Console</h3>
          {data.gsc.status === "ok" ? (
            <>
              <AngkaGsc d={data.gsc.data} />
              {!p.belumMulai && <GrafikHarian d={data.gsc.data} dari={p.dari} sampai={p.sampai} />}
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
                <TabelTeratas judul="Kata kunci teratas" kolom="Kata kunci" baris={data.gsc.data.kueri} kosong="Belum ada kata kunci yang tercatat." />
                <TabelTeratas
                  judul="Halaman teratas"
                  kolom="Halaman"
                  baris={gabungPerJalur(data.gsc.data.halaman)}
                  kosong="Belum ada halaman yang tercatat."
                />
              </div>
            </>
          ) : (
            <KotakStatus hasil={data.gsc} nama="Search Console" />
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-base font-semibold text-kayu-950">Google Analytics</h3>
          {data.ga4.status === "ok" ? (
            <>
              <AngkaGa4 d={data.ga4.data} />
              <DaftarEvent d={data.ga4.data} />
            </>
          ) : (
            <KotakStatus hasil={data.ga4} nama="Google Analytics" />
          )}
        </div>

        {slotSimpan?.(data)}

        <p className="text-xs text-stone-500">
          Angka Search Console biasanya tertunda 2–3 hari dari Google. Data di panel diperbarui paling lama setiap 1 jam.
        </p>
      </div>
    </section>
  );
}

export function DataGoogleMemuat() {
  return (
    <div className="card animate-pulse p-5" aria-busy="true" aria-label="Memuat data Google">
      <div className="h-5 w-48 rounded bg-kayu-100" />
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-kayu-50" />
        ))}
      </div>
    </div>
  );
}
