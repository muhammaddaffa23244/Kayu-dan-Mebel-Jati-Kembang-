import Link from "next/link";
import { ProductImage } from "@/components/ProductCard";
import type { EtalaseKategori } from "@/lib/data";
import { rentangHarga } from "@/lib/format";

/** Deretan kategori berfoto: nama, jumlah model, dan rentang harga per unit (semua dari database). */
export function KategoriBerfoto({ kategori, headingLevel = "h3" }: { kategori: EtalaseKategori[]; headingLevel?: "h2" | "h3" }) {
  const Judul = headingLevel;
  return (
    <ul className="tampil-grid grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
      {kategori.map((k) => (
        <li key={k.id_kategori} className="tampil flex">
          <Link
            href={`/kategori/${k.slug}`}
            className="card angkat kartu-sorot group flex w-full flex-col p-1.5 hover:border-kayu-200 sm:p-2"
          >
            <div className="overflow-hidden rounded-xl">
              <ProductImage
                produk={{ gambar: k.foto?.gambar ?? null, nama_produk: k.nama_kategori, alt_gambar: k.foto?.alt_gambar ?? null, slug_kategori: k.slug }}
                alt={k.foto ? `${k.foto.alt_gambar || k.foto.nama_produk}, contoh kategori ${k.nama_kategori}` : null}
                className="foto-halus w-full group-hover:scale-[1.04]"
                width={600}
                height={450}
              />
            </div>
            <div className="flex flex-1 flex-col px-2 pb-2 pt-3 sm:px-3">
              <div className="flex items-baseline justify-between gap-2">
                <Judul className="font-display text-lg font-semibold text-kayu-950 sm:text-xl">{k.nama_kategori}</Judul>
                <span className="text-xs tabular-nums text-stone-500">{k.jumlah} model</span>
              </div>
              <p className="mt-1 text-sm font-semibold tabular-nums text-kayu-700">
                {k.termurah !== null && k.termahal !== null ? rentangHarga(k.termurah, k.termahal) : "Segera hadir"}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
