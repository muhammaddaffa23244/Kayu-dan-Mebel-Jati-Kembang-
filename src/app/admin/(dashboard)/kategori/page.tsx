import Link from "next/link";
import { hapusKategori, simpanKategori } from "@/actions/admin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";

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
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <form method="get" className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="q" className="label">Cari kategori</label>
              <input id="q" name="q" defaultValue={q} placeholder="Nama kategori…" className="input" />
            </div>
            <button type="submit" className="btn-outline">Cari</button>
          </form>
          <div className="table-wrap mt-4 bg-white">
            <table className="table">
              <thead><tr><th>Kategori</th><th>Deskripsi</th><th>Produk</th><th>Aksi</th></tr></thead>
              <tbody>
                {kategori.map((k) => (
                  <tr key={k.id_kategori}>
                    <td className="font-medium">{k.nama_kategori}<br /><span className="text-xs text-stone-500">/kategori/{k.slug}</span></td>
                    <td className="text-stone-600">{k.deskripsi}</td>
                    <td>{k.jumlah}</td>
                    <td>
                      <div className="flex gap-2">
                        <Link href={`/admin/kategori?ubah=${k.id_kategori}`} className="btn-outline btn-sm">Ubah</Link>
                        <form action={hapusKategori}>
                          <input type="hidden" name="id_kategori" value={k.id_kategori} />
                          <ConfirmButton message={`Hapus kategori "${k.nama_kategori}"? Kategori yang masih dipakai produk tidak dapat dihapus.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">Kategori yang masih dipakai produk tidak dapat dihapus.</p>
        </div>

        <section className="card-pad h-fit lg:sticky lg:top-24">
          <h2 className="h-section mb-3">{diubah ? "Ubah kategori" : "Tambah kategori"}</h2>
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
              <SubmitButton className="btn-dark">Simpan kategori</SubmitButton>
              {diubah && <Link href="/admin/kategori" className="btn-outline">Batal</Link>}
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
