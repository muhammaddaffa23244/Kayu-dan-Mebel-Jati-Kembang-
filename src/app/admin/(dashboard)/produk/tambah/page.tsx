import { getKategoriList } from "@/lib/data";
import { ProdukForm } from "../ProdukForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tambah produk" };

export default async function TambahProdukPage() {
  const kategori = await getKategoriList();
  return (
    <div>
      <h1 className="h-page">Tambah produk</h1>
      <p className="mb-6 mt-1 text-sm text-stone-500">Kolom bertanda * wajib diisi. Gambar boleh menyusul.</p>
      <ProdukForm produk={null} kategori={kategori} />
    </div>
  );
}
