import Link from "next/link";
import { hapusKategori, simpanKategori } from "@/actions/admin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Kategori produk" };

type Props = { searchParams: Promise<{ q?: string; ubah?: string; pesan?: string; galat?: string }> };

// Wireframe A05 (Gambar 3.38)
export default async function KategoriAdminPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const kategori = await query<{ id_kategori: number; nama_kategori: string; slug: string; deskripsi: string; jumlah: number }>(
    `SELECT k.*, (SELECT COUNT(*) FROM produk p WHERE p.id_kategori = k.id_kategori) AS jumlah
     FROM kategori k ${q ? "WHERE k.nama_kategori ILIKE ?" : ""} ORDER BY k.id_kategori`,
    q ? [`%${q}%`] : [],
  );
  const diubah = sp.ubah ? kategori.find((k) => k.id_kategori === Number(sp.ubah)) ?? null : null;

  return (
    <div>
      <h1 className="h-page">Kategori produk</h1>
      <p className="mb-6 mt-1 text-sm text-stone-500">Kelompok produk di katalog. Kategori yang masih dipakai produk tidak dapat dihapus.</p>
      <div><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <div className="tata-kerja">
        <div className="min-w-0">
          <form method="get" className="card flex items-end gap-2 p-4">
            <div className="flex-1">
              <label htmlFor="q" className="label">Cari kategori</label>
              <input id="q" name="q" defaultValue={q} placeholder="Nama kategori…" className="input" />
            </div>
            <button type="submit" className="btn-outline">Cari</button>
          </form>
          <div className="table-wrap mt-4 bg-white">
            <table className="table tabel-hp">
              <thead><tr><th>Kategori</th><th>Deskripsi</th><th className="text-right">Produk</th><th className="text-right">Aksi</th></tr></thead>
              <tbody>
                {kategori.map((k) => (
                  <tr key={k.id_kategori}>
                    <td className="penuh align-middle font-semibold text-kayu-950">{k.nama_kategori}<span className="block text-xs font-normal text-stone-500">/kategori/{k.slug}</span></td>
                    <td className="penuh align-middle text-stone-600">{k.deskripsi}</td>
                    <td data-label="Produk" className="text-right align-middle">{k.jumlah}</td>
                    <td className="align-middle">
                      <div className="flex justify-end gap-2">
                        <Link href={`/admin/kategori?ubah=${k.id_kategori}`} className="btn-outline btn-sm">Ubah</Link>
                        <form action={hapusKategori}>
                          <input type="hidden" name="id_kategori" value={k.id_kategori} />
                          <ConfirmButton message={`Hapus kategori "${k.nama_kategori}"? Kategori yang masih dipakai produk tidak dapat dihapus.`} labelYa="Ya, hapus" className="btn-ikon-hapus" label={`Hapus kategori ${k.nama_kategori}`}><Icon name="hapus" className="h-4 w-4" aria-hidden /></ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <section className="card-pad kartu-samping">
          <div className="mb-4 flex items-start gap-3">
            <span className="kpi-ikon"><Icon name="tag" className="h-[18px] w-[18px]" aria-hidden /></span>
            <div className="min-w-0">
              <h2 className="h-section">{diubah ? "Ubah kategori" : "Tambah kategori"}</h2>
              <p className="text-xs text-stone-500">{diubah ? `Alamat halamannya: /kategori/${diubah.slug}` : "Nama kategori juga menjadi alamat halamannya, mis. /kategori/kusen."}</p>
            </div>
          </div>
          <ActionForm key={diubah?.id_kategori ?? "baru"} action={simpanKategori} className="space-y-3">
            {diubah && <input type="hidden" name="id_kategori" value={diubah.id_kategori} />}
            <div>
              <label htmlFor="nama_kategori" className="label">Nama kategori *</label>
              <input id="nama_kategori" name="nama_kategori" defaultValue={diubah?.nama_kategori} maxLength={100} required className="input" />
              <FieldError name="nama_kategori" />
            </div>
            <div>
              <label htmlFor="deskripsi" className="label">Deskripsi *</label>
              <textarea id="deskripsi" name="deskripsi" rows={3} defaultValue={diubah?.deskripsi} required className="input" />
              <FieldError name="deskripsi" />
            </div>
            <div className="flex gap-2">
              <SubmitButton className="btn-dark flex-1">Simpan kategori</SubmitButton>
              {diubah && <Link href="/admin/kategori" className="btn-outline">Batal</Link>}
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
