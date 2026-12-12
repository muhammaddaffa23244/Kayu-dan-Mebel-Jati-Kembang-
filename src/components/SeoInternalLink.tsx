import Link from "next/link";
import { queryOne } from "@/lib/db";

/** Internal link dari konten SEO (Gambar 2.7): tautan ke halaman lain dalam website yang sama. */
export async function SeoInternalLink({ href }: { href: string | null | undefined }) {
  if (!href || !href.startsWith("/") || href.startsWith("//")) return null;

  let label = href;
  const produk = href.match(/^\/produk\/([a-z0-9-]+)$/);
  const kategori = href.match(/^\/kategori\/([a-z0-9-]+)$/);
  if (produk) {
    const p = await queryOne<{ nama_produk: string }>("SELECT nama_produk FROM produk WHERE slug = ?", [produk[1]]);
    if (!p) return null;
    label = p.nama_produk;
  } else if (kategori) {
    const k = await queryOne<{ nama_kategori: string }>("SELECT nama_kategori FROM kategori WHERE slug = ?", [kategori[1]]);
    if (!k) return null;
    label = `Kategori ${k.nama_kategori}`;
  } else if (href === "/katalog") {
    label = "Katalog produk";
  } else if (href === "/tentang-kontak") {
    label = "Tentang & kontak";
  } else if (href === "/") {
    label = "Beranda";
  }

  return (
    <p className="mt-3 text-sm text-stone-600">
      Lihat juga:{" "}
      <Link href={href} className="link">
        {label}
      </Link>
    </p>
  );
}
