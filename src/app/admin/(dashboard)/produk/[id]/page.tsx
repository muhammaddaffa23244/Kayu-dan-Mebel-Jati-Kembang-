import Link from "next/link";
import { notFound } from "next/navigation";
import { getKategoriList, getProdukById } from "@/lib/data";
import { ProdukForm } from "../ProdukForm";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Ubah produk" };

export default async function UbahProdukPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const produk = await getProdukById(Number(id) || 0);
  if (!produk) notFound();
  const kategori = await getKategoriList();
  return (
    <div>
      <h1 className="h-page">Ubah produk</h1>
      <p className="mb-6 mt-1 text-sm text-stone-500">
        {produk.nama_produk}. URL halaman /produk/{produk.slug} diatur melalui{" "}
        <Link href={`/admin/seo/editor?produk=${produk.id_produk}`} className="link">editor konten SEO</Link>.
      </p>
      <ProdukForm produk={produk} kategori={kategori} />
    </div>
  );
}
