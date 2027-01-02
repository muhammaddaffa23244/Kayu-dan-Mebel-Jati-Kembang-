import "server-only";
import type { Metadata } from "next";
import { cache } from "react";
import { cachePublik } from "./cache-publik";
import { queryOne } from "./db";
import { getKategoriList } from "./data";

/*
 * SEO On-Page (Subbab 2.6 & 3.5.3): page title, meta description, keyword,
 * heading, URL, alt image, dan internal link disimpan pada tabel konten_seo
 * dan dikelola Admin. Hanya konten berstatus "publikasi" yang diterapkan;
 * bila belum ada, halaman memakai nilai bawaan dari data produk/kategori.
 */

export type KontenSEO = {
  id_seo: number;
  id_produk: number | null;
  keyword: string;
  title: string;
  meta_description: string;
  heading: string;
  url: string;
  alt_image: string | null;
  internal_link: string | null;
  /** [TAMBAHAN] Deskripsi SEO On-Page produk/kategori; tampil hanya bila status publikasi. */
  deskripsi: string | null;
  status: "draf" | "publikasi";
  diperbarui_pada: Date;
};

export function siteUrl(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
}

/** Properti Search Console: GSC_PROPERTY, atau properti domain (sc-domain:) dari SITE_URL. */
export function propertiGsc(): string {
  if (process.env.GSC_PROPERTY) return process.env.GSC_PROPERTY.trim();
  try {
    return `sc-domain:${new URL(siteUrl()).hostname.replace(/^www\./, "")}`;
  } catch {
    return "";
  }
}

/** Dipanggil generateMetadata & halaman sekaligus: cache() menyatukannya, cachePublik menyimpannya antar-permintaan. */
export const getSeoByUrl = cache(
  cachePublik(async (url: string): Promise<KontenSEO | null> => {
    return queryOne<KontenSEO>("SELECT * FROM konten_seo WHERE url = ? AND status = 'publikasi'", [url]);
  }, "seo-url"),
);

export async function getSeoByProduk(idProduk: number): Promise<KontenSEO | null> {
  return queryOne<KontenSEO>("SELECT * FROM konten_seo WHERE id_produk = ? AND status = 'publikasi'", [idProduk]);
}

/** Halaman non-produk yang dapat diberi konten SEO (halaman utama, katalog, kategori, profil). */
export async function getHalamanStatis(): Promise<{ url: string; label: string }[]> {
  const kategori = await getKategoriList();
  return [
    { url: "/", label: "Beranda" },
    { url: "/katalog", label: "Katalog & pencarian" },
    { url: "/tentang-kontak", label: "Tentang & kontak" },
    ...kategori.map((k) => ({ url: `/kategori/${k.slug}`, label: `Kategori: ${k.nama_kategori}` })),
  ];
}

export function buildMetadata(opts: {
  path: string;
  title: string;
  description: string;
  keyword?: string | null;
  image?: string | null;
  imageAlt?: string | null;
  absoluteTitle?: boolean;
}): Metadata {
  const url = `${siteUrl()}${opts.path}`;
  return {
    title: opts.absoluteTitle === false ? opts.title : { absolute: opts.title },
    description: opts.description,
    keywords: opts.keyword ? opts.keyword.split(",").map((k) => k.trim()).filter(Boolean) : undefined,
    alternates: { canonical: url },
    openGraph: {
      title: opts.title,
      description: opts.description,
      url,
      type: "website",
      locale: "id_ID",
      images: opts.image ? [{ url: `${siteUrl()}${opts.image}`, alt: opts.imageAlt ?? undefined }] : undefined,
    },
  };
}
