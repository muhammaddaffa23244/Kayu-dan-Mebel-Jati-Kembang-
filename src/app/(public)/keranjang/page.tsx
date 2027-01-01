import Link from "next/link";
import type { Metadata } from "next";
import { hapusItem, ubahJumlah } from "@/actions/keranjang";
import { ProductImage } from "@/components/ProductCard";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb, EmptyState, LangkahBelanja } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { getIsiKeranjang } from "@/lib/data";
import { InfoBelanjaRingkas } from "@/components/InfoBelanja";
import { SaranModel } from "@/components/SaranModel";
import { formatRupiah } from "@/lib/format";
import { statusToko } from "@/lib/toko";

export const metadata: Metadata = { title: "Keranjang", robots: { index: false } };

// Wireframe P06 (Gambar 3.28)
export default async function KeranjangPage() {
  const user = await requireUser("/keranjang");
  const [items, toko] = await Promise.all([getIsiKeranjang(user.id), statusToko()]);
  const unit = items.reduce((s, i) => s + i.jumlah, 0);
  const subtotal = items.reduce((s, i) => s + i.jumlah * i.harga, 0);

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Keranjang" }]} />
      <h1 className="h-page">Keranjang</h1>
      <LangkahBelanja aktif={1} />

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Keranjang Anda belum berisi produk" icon="keranjang">
            <p>Jelajahi kusen, pintu, jendela, dan mebel jati untuk mulai berbelanja.</p>
            <Link href="/katalog" className="btn-accent mt-5">Jelajahi katalog</Link>
          </EmptyState>
          <SaranModel judul="Mulai dari model ini" />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-label="Isi keranjang">
            <p className="text-sm font-semibold text-kayu-900">
              {unit} unit / {items.length} jenis produk
            </p>
            <ul className="mt-3 space-y-3">
              {items.map((i) => (
                <li key={i.id_detail_keranjang} className="card flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap">
                  <Link href={`/produk/${i.slug}`} className="shrink-0">
                    <ProductImage produk={i} className="w-24 rounded-lg sm:w-28" width={120} height={90} />
                  </Link>
                  <div className="min-w-40 flex-1">
                    <Link href={`/produk/${i.slug}`} className="font-semibold text-kayu-950 hover:underline">{i.nama_produk}</Link>
                    <p className="text-xs text-stone-500">Ukuran {i.ukuran}</p>
                    <p className="mt-1 text-sm text-stone-700">{formatRupiah(i.harga)} / unit</p>
                    <form action={hapusItem}>
                      <input type="hidden" name="id_detail" value={i.id_detail_keranjang} />
                      <button type="submit" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:underline">
                        <Icon name="hapus" className="h-3.5 w-3.5" /> Hapus produk
                      </button>
                    </form>
                  </div>
                  <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:flex-col sm:items-end">
                    <form action={ubahJumlah} className="flex items-center rounded-lg border border-kayu-200 bg-white">
                      <input type="hidden" name="id_detail" value={i.id_detail_keranjang} />
                      <button type="submit" name="aksi" value="kurang" className="h-9 w-9 text-kayu-800 hover:bg-kayu-50 disabled:text-stone-300" aria-label="Kurangi jumlah" disabled={i.jumlah <= 1}>−</button>
                      <span className="w-10 border-x border-kayu-200 text-center text-sm font-semibold leading-9" aria-label="Jumlah">{i.jumlah}</span>
                      <button type="submit" name="aksi" value="tambah" className="h-9 w-9 text-kayu-800 hover:bg-kayu-50" aria-label="Tambah jumlah">+</button>
                    </form>
                    <p className="font-bold text-kayu-800">{formatRupiah(i.jumlah * i.harga)}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/katalog" className="btn-outline mt-4"><Icon name="panah" className="h-4 w-4 rotate-180" aria-hidden /> Lanjut belanja</Link>
          </section>

          <aside className="card h-fit p-5 lg:sticky lg:top-36">
            <h2 className="h-section">Ringkasan pesanan</h2>
            <ul className="mt-3 space-y-1.5 text-sm text-stone-600">
              {items.map((i) => (
                <li key={i.id_detail_keranjang} className="flex justify-between gap-3">
                  <span>{i.nama_produk} × {i.jumlah}</span>
                  <span className="shrink-0">{formatRupiah(i.jumlah * i.harga)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-kayu-100 pt-4 text-lg font-bold">
              <span>Subtotal</span>
              <span className="text-kayu-800">{formatRupiah(subtotal)}</span>
            </div>
            <p className="hint">Biaya pengantaran dipilih saat checkout.</p>
            {toko.tutup ? (
              <>
                <button type="button" disabled className="btn-accent btn-lg mt-5 w-full cursor-not-allowed opacity-60">Toko sedang tutup</button>
                <p className="hint text-center">Checkout dibuka kembali setelah toko buka. Isi keranjang Anda tetap tersimpan.</p>
              </>
            ) : (
              <Link href="/checkout" className="btn-accent btn-lg mt-5 w-full">Lanjut checkout</Link>
            )}
            <div className="mt-5 border-t border-kayu-100 pt-4">
              <InfoBelanjaRingkas />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
