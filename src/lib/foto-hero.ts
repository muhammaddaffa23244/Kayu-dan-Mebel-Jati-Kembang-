import "server-only";
import { cachePublik } from "./cache-publik";
import { query } from "./db";
import { formatRupiah } from "./format";

/*
 * Model yang punya foto versi tajam (960 px) di public/hero/<slug>.webp.
 * Foto ini hanya dipakai selama produknya masih memakai foto asli (gambar = <slug>.jpg);
 * bila admin mengganti foto atau menghapus produk, model itu tidak ditampilkan.
 */
export const FOTO_HERO = [
  "jendela-jati-model-06",
  "lemari-jati-model-06",
  "meja-jati-model-05",
  "dipan-jati-model-03",
  "kursi-jati-model-02",
  "rak-jati-model-01",
];

export type FotoHero = { slug: string; nama: string; harga: string; alt: string };

/** Foto produk asli untuk panel halaman masuk dan daftar, urut sesuai FOTO_HERO. */
export const getFotoHero = cachePublik(async (): Promise<FotoHero[]> => {
  const baris = await query<{ slug: string; nama_produk: string; harga: number; gambar: string | null; alt_gambar: string | null }>(
    `SELECT slug, nama_produk, harga, gambar, alt_gambar FROM produk WHERE slug IN (${FOTO_HERO.map(() => "?").join(", ")})`,
    FOTO_HERO,
  );
  return FOTO_HERO.flatMap((slug) => {
    const p = baris.find((b) => b.slug === slug && b.gambar === `${slug}.jpg`);
    return p ? [{ slug, nama: p.nama_produk, harga: formatRupiah(Number(p.harga)), alt: p.alt_gambar || p.nama_produk }] : [];
  });
}, "foto-hero");
