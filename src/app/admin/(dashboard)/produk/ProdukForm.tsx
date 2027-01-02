import Link from "next/link";
import { simpanProduk } from "@/actions/admin";
import { ProductImage } from "@/components/ProductCard";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import type { Kategori, Produk } from "@/lib/data";
import { PilihGambar } from "./PilihGambar";

/** Form tambah / ubah produk (Wireframe A04, Gambar 3.37). */
export function ProdukForm({ produk, kategori }: { produk: Produk | null; kategori: Kategori[] }) {
  return (
    <ActionForm action={simpanProduk} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      {produk && <input type="hidden" name="id_produk" value={produk.id_produk} />}
      <section className="card-pad space-y-4">
        <h2 className="h-section">Informasi produk</h2>
        <div>
          <label htmlFor="nama_produk" className="label">Nama produk *</label>
          <input id="nama_produk" name="nama_produk" defaultValue={produk?.nama_produk} maxLength={150} required className="input" />
          <FieldError name="nama_produk" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="id_kategori" className="label">Kategori *</label>
            <select id="id_kategori" name="id_kategori" defaultValue={produk?.id_kategori ?? ""} required className="input">
              <option value="" disabled>Pilih kategori</option>
              {kategori.map((k) => <option key={k.id_kategori} value={k.id_kategori}>{k.nama_kategori}</option>)}
            </select>
            <FieldError name="id_kategori" />
          </div>
          <div>
            <label htmlFor="harga" className="label">Harga (Rp) *</label>
            <input id="harga" name="harga" inputMode="numeric" data-format="rupiah" autoComplete="off" defaultValue={produk ? Math.round(produk.harga).toLocaleString("id-ID") : ""} placeholder="1.500.000" required className="input" />
            <FieldError name="harga" />
            <p className="hint">Angka positif, tanpa titik, mis. 1500000.</p>
          </div>
        </div>
        <div>
          <label htmlFor="ukuran" className="label">Ukuran *</label>
          <input id="ukuran" name="ukuran" defaultValue={produk?.ukuran} placeholder="mis. 90 × 210 cm" maxLength={100} required className="input" />
          <FieldError name="ukuran" />
        </div>
        <div>
          <label htmlFor="spesifikasi" className="label">Spesifikasi *</label>
          <textarea id="spesifikasi" name="spesifikasi" rows={3} defaultValue={produk?.spesifikasi} placeholder="Material, konstruksi, finishing…" required className="input" />
          <FieldError name="spesifikasi" />
        </div>
        <div>
          <label htmlFor="deskripsi" className="label">Deskripsi *</label>
          <textarea id="deskripsi" name="deskripsi" rows={5} defaultValue={produk?.deskripsi} required className="input" />
          <FieldError name="deskripsi" />
          <p className="hint">Konten halaman produk: jelaskan bahan, ukuran, model, dan kegunaan produk (SEO On-Page).</p>
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="card-pad space-y-3">
          <h2 className="h-section">Gambar produk</h2>
          <PilihGambar
            adaGambar={Boolean(produk?.gambar)}
            awal={produk ? <ProductImage produk={produk} className="w-full rounded" /> : <div className="placeholder-img aspect-[4/3] rounded-xl">Belum ada gambar</div>}
          />
          <div>
            <label htmlFor="nama_file" className="label">Nama file</label>
            <input id="nama_file" name="nama_file" placeholder="mis. gawang-pintu-jati" defaultValue={produk?.gambar?.replace(/\.[a-z]+$/, "") ?? ""} className="input" />
            <p className="hint">Image SEO: gunakan nama deskriptif berisi kata kunci.</p>
          </div>
          <div>
            <label htmlFor="alt_gambar" className="label">Teks alternatif gambar</label>
            <textarea id="alt_gambar" name="alt_gambar" rows={2} maxLength={255} defaultValue={produk?.alt_gambar ?? ""} placeholder="mis. Gawang pintu kayu jati ukuran 90 × 210 cm" className="input" />
          </div>
        </section>
        <div className="flex gap-2">
          <SubmitButton className="btn-dark flex-1">Simpan produk</SubmitButton>
          <Link href="/admin/produk" className="btn-outline">Batal</Link>
        </div>
      </aside>
    </ActionForm>
  );
}
