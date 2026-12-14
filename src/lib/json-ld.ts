import "server-only";
import type { Pengaturan, Perusahaan, Produk } from "./data";
import { gambarUrl } from "./data";
import { siteUrl } from "./seo";

/*
 * Data terstruktur (JSON-LD, schema.org) untuk mesin pencari. Semua nilai diambil dari
 * database (profil perusahaan, pengaturan, produk, ulasan); properti yang datanya kosong
 * tidak ditulis, agar markup tidak pernah memuat informasi yang tidak tampil di halaman.
 */

type Json = Record<string, unknown>;

const abs = (path: string) => `${siteUrl()}${path}`;

/** Buang properti undefined/null/"" agar markup tetap bersih. */
function rapikan<T extends Json>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== "")) as T;
}

export function idToko() {
  return `${siteUrl()}/#toko`;
}

/** Toko mebel (LocalBusiness → FurnitureStore) beserta situsnya, untuk halaman Beranda. */
export function jsonLdToko(perusahaan: Perusahaan, pengaturan: Pengaturan): Json {
  const logo = pengaturan.logo ? abs(`/gambar/logo/${encodeURIComponent(pengaturan.logo)}`) : undefined;
  return {
    "@context": "https://schema.org",
    "@graph": [
      rapikan({
        "@type": "FurnitureStore",
        "@id": idToko(),
        name: perusahaan.nama_perusahaan,
        description: perusahaan.profil,
        url: abs("/"),
        logo,
        image: logo,
        telephone: perusahaan.no_telepon,
        email: perusahaan.email,
        address: perusahaan.alamat
          ? { "@type": "PostalAddress", streetAddress: perusahaan.alamat, addressCountry: "ID" }
          : undefined,
        currenciesAccepted: "IDR",
      }),
      {
        "@type": "WebSite",
        "@id": `${siteUrl()}/#situs`,
        name: pengaturan.nama_website,
        url: abs("/"),
        inLanguage: "id-ID",
        publisher: { "@id": idToko() },
      },
    ],
  };
}

/** Jejak navigasi (BreadcrumbList), sama persis dengan breadcrumb yang tampil di halaman. */
export function jsonLdBreadcrumb(items: { label: string; href?: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) =>
      rapikan({ "@type": "ListItem", position: i + 1, name: it.label, item: it.href ? abs(it.href) : undefined }),
    ),
  };
}

/** Produk dengan penawaran harga dan rating rata-rata dari ulasan pelanggan (bila ada). */
export function jsonLdProduk(
  produk: Produk,
  opsi: { deskripsi: string; ringkasan: { rata: number | null; jumlah: number } },
): Json {
  const gambar = gambarUrl(produk.gambar);
  const url = abs(`/produk/${produk.slug}`);
  return rapikan({
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#produk`,
    name: produk.nama_produk,
    description: opsi.deskripsi,
    image: gambar ? abs(gambar) : undefined,
    sku: String(produk.id_produk),
    category: produk.nama_kategori,
    size: produk.ukuran,
    url,
    offers: {
      "@type": "Offer",
      price: Number(produk.harga).toFixed(0),
      priceCurrency: "IDR",
      url,
      seller: { "@id": idToko() },
    },
    aggregateRating:
      opsi.ringkasan.jumlah > 0 && opsi.ringkasan.rata !== null
        ? {
            "@type": "AggregateRating",
            ratingValue: Number(opsi.ringkasan.rata).toFixed(1),
            reviewCount: opsi.ringkasan.jumlah,
            bestRating: 5,
            worstRating: 1,
          }
        : undefined,
  });
}
