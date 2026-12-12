import type { MetadataRoute } from "next";
import { query } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

// Sitemap (Gambar 2.1): peta situs untuk membantu mesin pencari mengindeks
// halaman utama, katalog, kategori, profil, dan seluruh halaman produk.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const kategori = await query<{ slug: string }>("SELECT slug FROM kategori ORDER BY id_kategori");
  const produk = await query<{ slug: string; dibuat_pada: Date; seo_update: Date | null }>(
    `SELECT p.slug, p.dibuat_pada, s.diperbarui_pada AS seo_update
     FROM produk p LEFT JOIN konten_seo s ON s.id_produk = p.id_produk ORDER BY p.id_produk`,
  );
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/katalog`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/tentang-kontak`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/ulasan`, changeFrequency: "weekly", priority: 0.5 },
    ...kategori.map((k) => ({ url: `${base}/kategori/${k.slug}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...produk.map((p) => ({
      url: `${base}/produk/${p.slug}`,
      lastModified: p.seo_update && p.seo_update > p.dibuat_pada ? p.seo_update : p.dibuat_pada,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
