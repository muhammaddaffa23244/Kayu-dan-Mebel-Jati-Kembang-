import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { tambahKeKeranjang } from "@/actions/keranjang";
import { TrackEvent } from "@/components/Analytics";
import { InfoBelanjaLengkap, InfoBelanjaRingkas } from "@/components/InfoBelanja";
import { JsonLd } from "@/components/JsonLd";
import { ProductCard, ProductImage } from "@/components/ProductCard";
import { SeoInternalLink } from "@/components/SeoInternalLink";
import { TanyaJawab } from "@/components/TanyaJawab";
import { Icon, ikonKategori } from "@/components/ui/Icon";
import { Breadcrumb, Stars } from "@/components/ui/Ui";
import { gambarUrl, getLayananAktif, getPerusahaan, getProdukBySlug, getProdukTerkait, getRingkasanUlasan } from "@/lib/data";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal, truncate, teksUlasan } from "@/lib/format";
import { jsonLdBreadcrumb, jsonLdProduk } from "@/lib/json-ld";
import { buildMetadata, getSeoByProduk } from "@/lib/seo";
import { FormBeli } from "./FormBeli";

/*
 * Halaman detail produk (Wireframe P03 / Gambar 3.27).
 * SEO On-Page: title & meta description dari konten SEO (fallback ke data
 * produk), satu H1 (heading), URL /produk/<slug>, alt gambar, breadcrumb,
 * internal link, dan produk terkait.
 */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ ditambahkan?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const produk = await getProdukBySlug(slug);
  if (!produk) return { title: "Produk tidak ditemukan", robots: { index: false } };
  const seo = await getSeoByProduk(produk.id_produk);
  return buildMetadata({
    path: `/produk/${produk.slug}`,
    title: seo?.title ?? `${produk.nama_produk} ${produk.ukuran} | Jati Kembang Madiun`,
    description: seo?.meta_description ?? truncate(produk.deskripsi, 160),
    keyword: seo?.keyword,
    image: gambarUrl(produk.gambar),
    imageAlt: seo?.alt_image ?? produk.alt_gambar,
  });
}

export default async function ProdukPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { ditambahkan } = await searchParams;
  const produk = await getProdukBySlug(slug);
  if (!produk) notFound();

  const [seo, terkait, ringkasan, ulasan, layanan, perusahaan] = await Promise.all([
    getSeoByProduk(produk.id_produk),
    getProdukTerkait(produk),
    getRingkasanUlasan(produk.id_produk),
    query<{ rating: number; komentar: string; tanggal_ulasan: Date; nama: string }>(
      `SELECT u.rating, u.komentar, u.tanggal_ulasan, us.nama FROM ulasan u JOIN "user" us ON us.id_user = u.id_user
       WHERE u.id_produk = ? ORDER BY u.tanggal_ulasan DESC LIMIT 10`,
      [produk.id_produk],
    ),
    getLayananAktif(),
    getPerusahaan(),
  ]);
  const jumlahDitambahkan = Number(ditambahkan) || 0;
  const jejak = [
    { label: "Beranda", href: "/" },
    { label: "Katalog", href: "/katalog" },
    { label: produk.nama_kategori, href: `/kategori/${produk.slug_kategori}` },
    { label: produk.nama_produk },
  ];

  return (
    <div className="container-page py-8">
      <Breadcrumb items={jejak} />
      <JsonLd data={jsonLdBreadcrumb(jejak)} />
      <JsonLd
        data={jsonLdProduk(produk, {
          deskripsi: seo?.meta_description ?? truncate(produk.deskripsi, 300),
          ringkasan,
          merek: perusahaan?.nama_perusahaan || "Jati Kembang",
          layanan,
          ulasan,
        })}
      />
      {/* GA4: pelanggan membuka detail produk (Subbab 3.8.2, event view_item). */}
      <TrackEvent
        name="view_item"
        params={{
          currency: "IDR",
          value: produk.harga,
          items: [{ item_id: String(produk.id_produk), item_name: produk.nama_produk, item_category: produk.nama_kategori, price: produk.harga }],
        }}
      />

      {jumlahDitambahkan > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900" role="status">
          <TrackEvent
            name="add_to_cart"
            params={{
              currency: "IDR",
              value: produk.harga * jumlahDitambahkan,
              items: [{ item_id: String(produk.id_produk), item_name: produk.nama_produk, price: produk.harga, quantity: jumlahDitambahkan }],
            }}
          />
          <p className="flex items-center gap-2">
            <Icon name="centang" className="h-5 w-5 shrink-0 text-green-700" />
            <span>
              {jumlahDitambahkan} {produk.nama_produk} ditambahkan ke keranjang; subtotal {formatRupiah(produk.harga * jumlahDitambahkan)}.
            </span>
          </p>
          <span className="flex gap-2">
            <Link href="/katalog" className="btn-outline btn-sm">Lanjut belanja</Link>
            <Link href="/keranjang" className="btn-dark btn-sm">Lihat keranjang</Link>
          </span>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="lg:sticky lg:top-36 lg:self-start">
          <div className="card overflow-hidden p-2">
            <ProductImage produk={produk} alt={seo?.alt_image} className="w-full rounded-lg" width={800} height={600} eager sizes="(min-width: 1024px) 50vw, 100vw" />
          </div>
        </div>

        <div>
          <Link href={`/kategori/${produk.slug_kategori}`} className="inline-flex items-center gap-1.5 rounded-full bg-kayu-100 px-3 py-1 text-xs font-semibold text-kayu-800 hover:bg-kayu-200">
            <Icon name={ikonKategori(produk.slug_kategori)} className="h-3.5 w-3.5" /> {produk.nama_kategori}
          </Link>
          <h1 className="mt-3 font-display text-4xl leading-[1.05] text-kayu-950 md:text-5xl">{seo?.heading ?? produk.nama_produk}</h1>
          <a href="#ulasan" className="mt-1 inline-flex min-h-10 items-center gap-2 text-sm text-stone-600 hover:underline">
            {ringkasan.jumlah > 0 && ringkasan.rata !== null ? (
              <>
                <Stars value={ringkasan.rata} /> <strong className="text-kayu-950">{ringkasan.rata.toFixed(1)}</strong> • {ringkasan.jumlah} ulasan
              </>
            ) : (
              "Belum ada ulasan"
            )}
          </a>
          <p className="mt-4 font-display text-4xl text-kayu-800">{formatRupiah(produk.harga)}</p>
          <p className="mt-1 text-sm text-stone-600">
            Ukuran <span className="font-semibold text-kayu-950">{produk.ukuran}</span>
          </p>

          <div className="card mt-6 p-5">
            <FormBeli action={tambahKeKeranjang} idProduk={produk.id_produk} harga={produk.harga} />
            <div className="mt-5 border-t border-kayu-100 pt-4">
              <InfoBelanjaRingkas namaProduk={produk.nama_produk} />
            </div>
          </div>
          <SeoInternalLink href={seo?.internal_link} />
        </div>
      </div>

      <nav aria-label="Bagian produk" className="sticky top-16 z-30 mt-12 hidden border-b border-kayu-200 bg-kayu-50 md:block">
        <ul className="flex gap-6 text-sm font-semibold">
          <li><a href="#deskripsi" className="block border-b-2 border-transparent py-3 hover:border-madu-500">Deskripsi</a></li>
          <li><a href="#spesifikasi" className="block border-b-2 border-transparent py-3 hover:border-madu-500">Spesifikasi</a></li>
          <li><a href="#ulasan" className="block border-b-2 border-transparent py-3 hover:border-madu-500">Ulasan ({ringkasan.jumlah})</a></li>
          <li><a href="#info-belanja" className="block border-b-2 border-transparent py-3 hover:border-madu-500">Pengiriman &amp; pembayaran</a></li>
          <li><a href="#tanya-jawab" className="block border-b-2 border-transparent py-3 hover:border-madu-500">Tanya jawab</a></li>
        </ul>
      </nav>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section id="deskripsi" className="card scroll-mt-12 p-6" aria-labelledby="judul-deskripsi">
          <h2 id="judul-deskripsi" className="h-section">Deskripsi</h2>
          <div className="mt-3 whitespace-pre-line leading-relaxed text-stone-700">{seo?.deskripsi || produk.deskripsi}</div>
        </section>
        <section id="spesifikasi" className="card scroll-mt-12 p-6" aria-labelledby="judul-spesifikasi">
          <h2 id="judul-spesifikasi" className="h-section">Spesifikasi</h2>
          <dl className="mt-3 divide-y divide-kayu-100 text-sm">
            <div className="flex gap-4 py-2"><dt className="w-28 shrink-0 text-stone-500">Kategori</dt><dd className="font-medium">{produk.nama_kategori}</dd></div>
            <div className="flex gap-4 py-2"><dt className="w-28 shrink-0 text-stone-500">Ukuran</dt><dd className="font-medium">{produk.ukuran}</dd></div>
          </dl>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-stone-700">{produk.spesifikasi}</p>
        </section>
      </div>

      <section id="ulasan" className="mt-6 scroll-mt-12" aria-labelledby="judul-ulasan">
        <div className="card p-6">
          <h2 id="judul-ulasan" className="h-section">Ulasan pelanggan</h2>
          {ulasan.length === 0 ? (
            <p className="mt-2 text-sm text-stone-600">Belum ada ulasan. Ulasan dapat diberikan pelanggan setelah pesanan selesai.</p>
          ) : (
            <div className="mt-4 grid gap-8 md:grid-cols-[220px_1fr]">
              <div>
                <p className="font-display text-6xl leading-none text-kayu-950">{ringkasan.rata?.toFixed(1)}</p>
                <Stars value={ringkasan.rata ?? 0} />
                <p className="mt-1 text-sm text-stone-500">{ringkasan.jumlah} ulasan</p>
                <ul className="mt-4 space-y-1.5" aria-label="Sebaran rating">
                  {ringkasan.sebaran.map((r) => (
                    <li key={r.bintang} className="flex items-center gap-2 text-xs text-stone-600">
                      <span className="w-3">{r.bintang}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-kayu-100">
                        <span className="block h-full rounded-full bg-madu-500" style={{ width: `${ringkasan.jumlah ? (r.n / ringkasan.jumlah) * 100 : 0}%` }} />
                      </span>
                      <span className="w-5 text-right">{r.n}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <ul className="space-y-4">
                {ulasan.map((u, i) => (
                  <li key={i} className="border-b border-kayu-100 pb-4 last:border-0">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-kayu-900 text-sm font-bold text-madu-300">
                        {u.nama.charAt(0).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{u.nama.split(" ")[0]}</p>
                        <p className="text-xs text-stone-500"><Stars value={u.rating} /> • {formatTanggal(u.tanggal_ulasan)}</p>
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-stone-700">{teksUlasan(u.komentar)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <div className="mt-14">
        <InfoBelanjaLengkap />
      </div>

      {terkait.length > 0 && (
        <section className="mt-14" aria-labelledby="judul-terkait">
          <h2 id="judul-terkait" className="font-display text-3xl text-kayu-950">Produk terkait</h2>
          <div className="tampil-grid mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {terkait.map((p) => (
              <div key={p.id_produk} className="tampil flex">
                <ProductCard produk={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      <TanyaJawab className="mt-16 border-t border-kayu-200 pt-12" />
    </div>
  );
}
