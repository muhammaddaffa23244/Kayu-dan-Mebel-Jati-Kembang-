import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { Icon } from "@/components/ui/Icon";
import { EmptyState } from "@/components/ui/Ui";
import { cariProduk, getKategoriDenganJumlah, type Kategori } from "@/lib/data";
import { formatRupiah } from "@/lib/format";

const PER_HALAMAN = 12;

const URUTAN = [
  ["nama", "Nama A–Z"],
  ["terbaru", "Terbaru"],
  ["harga-naik", "Harga terendah"],
  ["harga-turun", "Harga tertinggi"],
] as const;

export type FilterKatalog = { q: string; urut: string; halaman: number; min?: number; max?: number };

/** Membaca filter dari query string (dipakai /katalog dan /kategori/[slug]). */
export function bacaFilter(sp: { q?: string; urut?: string; halaman?: string; min?: string; max?: string }): FilterKatalog {
  const angka = (v?: string) => {
    const n = Number((v ?? "").replace(/\D/g, ""));
    return v && Number.isFinite(n) && n > 0 ? n : undefined;
  };
  let min = angka(sp.min);
  let max = angka(sp.max);
  if (min !== undefined && max !== undefined && min > max) [min, max] = [max, min];
  return {
    q: (sp.q ?? "").trim().slice(0, 100),
    urut: URUTAN.some(([v]) => v === sp.urut) ? sp.urut! : "nama",
    halaman: Math.max(1, Math.floor(Number(sp.halaman)) || 1),
    min,
    max,
  };
}

/** Daftar produk + pencarian, filter kategori & harga, urutan, dan halaman (Wireframe P02 / Gambar 3.26). */
export async function CatalogView({ filter, kategori, basePath }: { filter: FilterKatalog; kategori: Kategori | null; basePath: string }) {
  const { q, urut, halaman, min, max } = filter;
  const semuaKategori = await getKategoriDenganJumlah();
  const { items, total } = await cariProduk({
    q: q || undefined,
    idKategori: kategori?.id_kategori,
    hargaMin: min,
    hargaMax: max,
    urut,
    limit: PER_HALAMAN,
    offset: (halaman - 1) * PER_HALAMAN,
  });
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));

  /** Membuat URL dengan filter saat ini, diubah sebagian. */
  const href = (ubah: Partial<FilterKatalog> & { path?: string }) => {
    const f = { ...filter, halaman: 1, ...ubah };
    const sp = new URLSearchParams();
    if (f.q) sp.set("q", f.q);
    if (f.min) sp.set("min", String(f.min));
    if (f.max) sp.set("max", String(f.max));
    if (f.urut && f.urut !== "nama") sp.set("urut", f.urut);
    if (f.halaman > 1) sp.set("halaman", String(f.halaman));
    const path = ubah.path ?? basePath;
    return sp.size ? `${path}?${sp}` : path;
  };

  const filterAktif = [
    q && { label: `“${q}”`, href: href({ q: "" }) },
    kategori && { label: kategori.nama_kategori, href: href({ path: "/katalog" }) },
    min && { label: `Mulai ${formatRupiah(min)}`, href: href({ min: undefined }) },
    max && { label: `Sampai ${formatRupiah(max)}`, href: href({ max: undefined }) },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div className="grid gap-8 md:grid-cols-[250px_1fr]">
      {/* Filter ikut menempel saat daftar produk digulir, jadi tidak menyisakan kolom kosong di bawahnya. */}
      <aside className="md:sticky md:top-24 md:self-start">
        <input type="checkbox" id="buka-filter" className="peer sr-only" />
        <label htmlFor="buka-filter" className="btn-outline w-full cursor-pointer md:hidden">
          <Icon name="filter" className="h-4 w-4" /> Filter &amp; kategori
        </label>
        <div className="mt-3 hidden space-y-5 peer-checked:block md:mt-0 md:block">
          <nav aria-label="Kategori" className="card p-4">
            <p className="font-display text-lg font-semibold text-kayu-950">Kategori</p>
            <ul className="mt-2 space-y-0.5 text-sm">
              <li>
                <Link
                  href={href({ path: "/katalog" })}
                  className={`flex justify-between rounded-xl px-3 py-2 transition ${!kategori ? "bg-gradient-to-b from-kayu-700 to-kayu-900 font-semibold text-kayu-50 shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_6px_14px_-6px_rgb(43_29_18/0.5)]" : "text-stone-700 hover:bg-kayu-50"}`}
                >
                  Semua kategori
                </Link>
              </li>
              {semuaKategori.map((k) => (
                <li key={k.id_kategori}>
                  <Link
                    href={href({ path: `/kategori/${k.slug}` })}
                    className={`flex justify-between rounded-xl px-3 py-2 transition ${kategori?.id_kategori === k.id_kategori ? "bg-gradient-to-b from-kayu-700 to-kayu-900 font-semibold text-kayu-50 shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_6px_14px_-6px_rgb(43_29_18/0.5)]" : "text-stone-700 hover:bg-kayu-50"}`}
                  >
                    {k.nama_kategori}
                    <span className="opacity-70">{k.jumlah}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <form action={basePath} method="get" className="card space-y-4 p-4">
            <div>
              <label htmlFor="q" className="label">Kata kunci</label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="mis. kusen" className="input" />
            </div>
            <fieldset>
              <legend className="label">Rentang harga (Rp)</legend>
              <div className="flex items-center gap-2">
                <input name="min" inputMode="numeric" aria-label="Harga minimum" defaultValue={min ?? ""} placeholder="Min" className="input" />
                <span className="text-stone-400">–</span>
                <input name="max" inputMode="numeric" aria-label="Harga maksimum" defaultValue={max ?? ""} placeholder="Maks" className="input" />
              </div>
            </fieldset>
            {urut !== "nama" && <input type="hidden" name="urut" value={urut} />}
            <button type="submit" className="btn-dark w-full">Terapkan filter</button>
            {filterAktif.length > 0 && (
              <Link href="/katalog" className="block text-center text-sm text-kayu-700 hover:underline">Reset semua filter</Link>
            )}
          </form>
        </div>
      </aside>

      <section aria-labelledby="judul-hasil">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p id="judul-hasil" className="text-sm text-stone-600" aria-live="polite">
            <strong className="text-kayu-950">{total}</strong> produk ditemukan
          </p>
          <nav aria-label="Urutkan" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-stone-500">Urutkan:</span>
            {URUTAN.map(([v, l]) => (
              <Link key={v} href={href({ urut: v })} aria-current={urut === v ? "true" : undefined} className={`chip ${urut === v ? "chip-aktif" : ""}`}>
                {l}
              </Link>
            ))}
          </nav>
        </div>

        {filterAktif.length > 0 && (
          <ul aria-label="Filter aktif" className="mt-3 flex flex-wrap gap-2">
            {filterAktif.map((f) => (
              <li key={f.label}>
                <Link href={f.href} className="chip bg-madu-100" aria-label={`Hapus filter ${f.label}`}>
                  {f.label} <Icon name="tutup" className="h-3.5 w-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {items.length === 0 ? (
          <div className="mt-5">
            <EmptyState title="Tidak ada produk ditemukan." icon="cari">
              Coba kata kunci lain, ubah rentang harga, atau{" "}
              <Link href="/katalog" className="link">lihat semua produk</Link>.
            </EmptyState>
          </div>
        ) : (
          <div className="tampil-grid mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {items.map((p) => (
              <div key={p.id_produk} className="tampil flex">
                <ProductCard produk={p} headingLevel="h2" />
              </div>
            ))}
          </div>
        )}

        {jumlahHalaman > 1 && (
          <nav aria-label="Halaman" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
            {halaman > 1 && <Link href={href({ halaman: halaman - 1 })} className="btn-outline btn-sm">← Sebelumnya</Link>}
            {Array.from({ length: jumlahHalaman }, (_, i) => i + 1)
              .filter((n) => n === 1 || n === jumlahHalaman || Math.abs(n - halaman) <= 1)
              .map((n, i, arr) => (
                <span key={n} className="flex items-center gap-1.5">
                  {i > 0 && n - arr[i - 1] > 1 && <span className="text-stone-400">…</span>}
                  <Link
                    href={href({ halaman: n })}
                    aria-current={n === halaman ? "page" : undefined}
                    className={`flex h-9 min-w-9 items-center justify-center rounded-full border px-2 text-sm shadow-serat-sm transition ${n === halaman ? "border-kayu-900 bg-gradient-to-b from-kayu-700 to-kayu-900 font-semibold text-kayu-50" : "border-kayu-200 bg-white hover:bg-kayu-50"}`}
                  >
                    {n}
                  </Link>
                </span>
              ))}
            {halaman < jumlahHalaman && <Link href={href({ halaman: halaman + 1 })} className="btn-outline btn-sm">Berikutnya →</Link>}
          </nav>
        )}
      </section>
    </div>
  );
}
