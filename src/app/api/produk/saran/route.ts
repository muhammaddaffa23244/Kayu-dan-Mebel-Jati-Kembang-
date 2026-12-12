import { cariProduk } from "@/lib/data";

export const dynamic = "force-dynamic";

/** Saran pencarian (maks. 6 produk) untuk kotak cari di navbar. */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return Response.json({ items: [], total: 0 });
  const { items, total } = await cariProduk({ q, limit: 6 });
  return Response.json({
    total,
    items: items.map((p) => ({
      nama: p.nama_produk,
      slug: p.slug,
      kategori: p.nama_kategori,
      harga: p.harga,
    })),
  });
}
