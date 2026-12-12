import { getKategoriList } from "@/lib/data";
import { ProdukForm } from "../ProdukForm";

export default async function TambahProdukPage() {
  const kategori = await getKategoriList();
  return (
    <div>
      <h1 className="h-page">Tambah produk</h1>
      <p className="mb-6 mt-1 text-sm text-stone-500">Mode tambah: semua field wajib diisi kecuali gambar.</p>
      <ProdukForm produk={null} kategori={kategori} />
    </div>
  );
}
