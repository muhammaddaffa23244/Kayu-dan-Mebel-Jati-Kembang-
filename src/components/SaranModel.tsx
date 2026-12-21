import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { cariProduk } from "@/lib/data";

/**
 * Saran model untuk halaman yang masih kosong (keranjang, pesanan). Isinya produk nyata terbaru dari katalog,
 * jadi pembeli tidak berhenti di jalan buntu. Tidak tampil apa pun bila katalog kosong.
 */
export async function SaranModel({ judul = "Model yang baru masuk", jumlah = 4 }: { judul?: string; jumlah?: number }) {
  const { items } = await cariProduk({ urut: "terbaru", limit: jumlah });
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="judul-saran" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="judul-saran" className="font-display text-2xl font-semibold text-kayu-950">{judul}</h2>
        <Link href="/katalog" className="link text-sm font-semibold">Lihat semua model</Link>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {items.map((p) => (
          <li key={p.id_produk} className="flex">
            <ProductCard produk={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
