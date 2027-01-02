import { notFound } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { getHalamanStatis, siteUrl, type KontenSEO } from "@/lib/seo";
import { susunSemuaDrafSeo } from "@/lib/seo-draf";
import { SeoEditorForm } from "./SeoEditorForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Editor konten SEO" };

type Props = { searchParams: Promise<{ id?: string; produk?: string }> };

// Wireframe A10 (Gambar 3.43)
export default async function EditorSeoPage({ searchParams }: Props) {
  const sp = await searchParams;
  const ada = sp.id ? await queryOne<KontenSEO>("SELECT * FROM konten_seo WHERE id_seo = ?", [Number(sp.id) || 0]) : null;
  if (sp.id && !ada) notFound();

  const produk = await query<{ id_produk: number; nama_produk: string; slug: string; alt_gambar: string | null; deskripsi: string; terpakai: number }>(
    `SELECT p.id_produk, p.nama_produk, p.slug, p.alt_gambar, p.deskripsi, (s.id_seo IS NOT NULL) AS terpakai
     FROM produk p LEFT JOIN konten_seo s ON s.id_produk = p.id_produk ORDER BY p.nama_produk`,
  );
  const urlTerpakai = new Set((await query<{ url: string }>("SELECT url FROM konten_seo")).map((r) => r.url));
  const halaman = (await getHalamanStatis()).map((h) => ({ ...h, terpakai: urlTerpakai.has(h.url) }));

  const prefill = !ada && sp.produk ? produk.find((p) => p.id_produk === Number(sp.produk)) : undefined;
  // Dari daftar "Produk belum memiliki konten SEO": form langsung berisi draf otomatis (tetap bisa diubah).
  const saran = prefill ? (await susunSemuaDrafSeo()).find((d) => d.id_produk === prefill.id_produk) : undefined;

  return (
    <div>
      <h1 className="h-page">{ada ? "Ubah konten SEO" : "Buat konten SEO"}</h1>
      <p className="mb-6 mt-1 text-sm text-stone-500">Atur elemen SEO On-Page untuk halaman produk atau halaman lain website.</p>
      <SeoEditorForm
        awal={{
          id_seo: ada?.id_seo ?? null,
          id_produk: ada?.id_produk ?? prefill?.id_produk ?? null,
          url: ada?.url ?? (prefill ? `/produk/${prefill.slug}` : ""),
          keyword: ada?.keyword ?? saran?.keyword ?? "",
          title: ada?.title ?? saran?.title ?? "",
          meta_description: ada?.meta_description ?? saran?.meta_description ?? "",
          heading: ada?.heading ?? saran?.heading ?? prefill?.nama_produk ?? "",
          alt_image: ada?.alt_image ?? saran?.alt_image ?? prefill?.alt_gambar ?? "",
          internal_link: ada?.internal_link ?? saran?.internal_link ?? "",
          deskripsi: ada?.deskripsi ?? saran?.deskripsi ?? prefill?.deskripsi ?? "",
          status: ada?.status ?? "draf",
        }}
        produk={produk.map((p) => ({ ...p, terpakai: Boolean(p.terpakai) }))}
        halaman={halaman}
        domain={siteUrl().replace(/^https?:\/\//, "")}
      />
    </div>
  );
}
