import "server-only";
import type { Pengaturan, Perusahaan, Produk } from "./data";
import { gambarUrl } from "./data";
import { teksUlasan } from "./format";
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
        hasMerchantReturnPolicy: jsonLdKebijakanRetur(),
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

/*
 * Kebijakan retur yang sama dengan teks "Pengembalian barang" di InfoBelanja: pesanan
 * bisa dibatalkan selama belum dibayar, barang yang sudah dibayar tidak dapat diretur.
 * Bila kebijakan toko berubah, ubah juga teks di InfoBelanja.tsx.
 */
export function jsonLdKebijakanRetur(): Json {
  return {
    "@type": "MerchantReturnPolicy",
    "@id": `${siteUrl()}/#kebijakan-retur`,
    applicableCountry: "ID",
    returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
  };
}

type Layanan = { nama_layanan: string; biaya: number; estimasi: string | null };
type UlasanTampil = { rating: number; komentar: string; tanggal_ulasan: Date | string; nama: string };

/** "2-3 Hari" → {min: 2, max: 3}; "1 minggu" → {min: 7, max: 7}. null bila tidak terbaca. */
function rentangHari(estimasi: string | null) {
  if (!estimasi) return null;
  const angka = (estimasi.match(/\d+/g) ?? []).map(Number);
  if (angka.length === 0) return null;
  const kali = /minggu/i.test(estimasi) ? 7 : /hari/i.test(estimasi) ? 1 : 0;
  if (!kali) return null;
  return { min: Math.min(...angka) * kali, max: Math.max(...angka) * kali };
}

const hari = (minValue: number, maxValue: number) => ({ "@type": "QuantitativeValue", minValue, maxValue, unitCode: "DAY" });

/** Ongkos dan lama pengantaran per layanan aktif (sama dengan yang tampil di "Sebelum Anda membeli"). */
function jsonLdPengiriman(layanan: Layanan[]) {
  return layanan.map((l) => {
    const rentang = rentangHari(l.estimasi);
    return rapikan({
      "@type": "OfferShippingDetails",
      shippingLabel: l.nama_layanan,
      shippingRate: { "@type": "MonetaryAmount", value: Number(l.biaya), currency: "IDR" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "ID" },
      deliveryTime: rentang
        ? {
            "@type": "ShippingDeliveryTime",
            // Barang disiapkan paling lama 1 hari setelah dibayar, lalu dikirim sesuai estimasi layanan.
            handlingTime: hari(0, 1),
            transitTime: hari(rentang.min, rentang.max),
          }
        : undefined,
    });
  });
}

function tanggalIso(t: Date | string) {
  const d = t instanceof Date ? t : new Date(t);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
}

/** Produk dengan penawaran (harga, ketersediaan, ongkir, retur), merek, rating, dan ulasan yang tampil. */
export function jsonLdProduk(
  produk: Produk,
  opsi: {
    deskripsi: string;
    ringkasan: { rata: number | null; jumlah: number };
    merek: string;
    layanan: Layanan[];
    ulasan: UlasanTampil[];
  },
): Json {
  const gambar = gambarUrl(produk.gambar);
  const url = abs(`/produk/${produk.slug}`);
  const sku = String(produk.id_produk);
  const pengiriman = jsonLdPengiriman(opsi.layanan);
  const ulasan = opsi.ulasan
    .map((u) => ({ ...u, isi: teksUlasan(u.komentar), namaDepan: (u.nama ?? "").trim().split(/\s+/)[0] }))
    .filter((u) => u.namaDepan && u.rating >= 1 && u.rating <= 5);
  return rapikan({
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#produk`,
    name: produk.nama_produk,
    description: opsi.deskripsi,
    image: gambar ? abs(gambar) : undefined,
    sku,
    // Produk buatan sendiri: nomor produk toko dipakai sebagai MPN, merek = nama perusahaan.
    mpn: `JK-${sku}`,
    brand: { "@type": "Brand", name: opsi.merek },
    manufacturer: { "@id": idToko() },
    category: produk.nama_kategori,
    size: produk.ukuran,
    url,
    offers: rapikan({
      "@type": "Offer",
      price: Number(produk.harga).toFixed(0),
      priceCurrency: "IDR",
      // Tidak ada stok terbatas: setiap produk di katalog selalu bisa dipesan.
      availability: "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url,
      seller: { "@id": idToko() },
      shippingDetails: pengiriman.length > 0 ? pengiriman : undefined,
      hasMerchantReturnPolicy: jsonLdKebijakanRetur(),
    }),
    review:
      ulasan.length > 0
        ? ulasan.map((u) =>
            rapikan({
              "@type": "Review",
              author: { "@type": "Person", name: u.namaDepan },
              datePublished: tanggalIso(u.tanggal_ulasan),
              reviewBody: u.isi,
              reviewRating: { "@type": "Rating", ratingValue: Number(u.rating), bestRating: 5, worstRating: 1 },
            }),
          )
        : undefined,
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
