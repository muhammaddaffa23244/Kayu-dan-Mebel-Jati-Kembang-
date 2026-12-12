import Link from "next/link";
import { hapusAdmin, simpanAdmin } from "@/actions/superadmin";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";

type Props = { searchParams: Promise<{ q?: string; ubah?: string; pesan?: string; galat?: string }> };

// Wireframe S03 (Gambar 3.46) — atribut class Admin: nama, email, password.
export default async function KelolaKaryawanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const admin = await query<{ id_admin: number; nama: string; email: string }>(
    `SELECT id_admin, nama, email FROM admin ${q ? "WHERE nama ILIKE ? OR email ILIKE ?" : ""} ORDER BY nama`,
    q ? [`%${q}%`, `%${q}%`] : [],
  );
  const diubah = sp.ubah ? admin.find((a) => a.id_admin === Number(sp.ubah)) ?? null : null;

  return (
    <div>
      <h1 className="h-page">Kelola admin / karyawan</h1>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <form method="get" className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="q" className="label">Cari nama / email admin</label>
              <input id="q" name="q" defaultValue={q} className="input" />
            </div>
            <button type="submit" className="btn-outline">Cari</button>
          </form>
          {admin.length === 0 ? (
            <div className="mt-4"><EmptyState title="Belum ada akun admin." /></div>
          ) : (
            <div className="table-wrap mt-4 bg-white">
              <table className="table">
                <thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Aksi</th></tr></thead>
                <tbody>
                  {admin.map((a) => (
                    <tr key={a.id_admin}>
                      <td>{a.nama}</td>
                      <td>{a.email}</td>
                      <td>Admin</td>
                      <td>
                        <div className="flex gap-2">
                          <Link href={`/superadmin/karyawan?ubah=${a.id_admin}`} className="btn-outline btn-sm">Ubah</Link>
                          <form action={hapusAdmin}>
                            <input type="hidden" name="id_admin" value={a.id_admin} />
                            <ConfirmButton message={`Hapus akun admin "${a.nama}"? Akun tidak dapat mengakses area admin setelah dihapus.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="hint">Password tidak pernah ditampilkan.</p>
        </div>

        <section className="card-pad h-fit">
          <h2 className="h-section mb-3">{diubah ? "Ubah admin" : "Tambah admin"}</h2>
          <ActionForm key={diubah?.id_admin ?? "baru"} action={simpanAdmin} className="space-y-3">
            {diubah && <input type="hidden" name="id_admin" value={diubah.id_admin} />}
            <div>
              <label htmlFor="nama" className="label">Nama *</label>
              <input id="nama" name="nama" defaultValue={diubah?.nama} required className="input" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email *</label>
              <input id="email" name="email" type="email" defaultValue={diubah?.email} required className="input" />
            </div>
            <div>
              <label htmlFor="password" className="label">Password {diubah ? "" : "*"}</label>
              <input id="password" name="password" type="password" autoComplete="new-password" className="input" />
              <p className="hint">{diubah ? "Kosongkan bila password tidak diganti." : "Wajib saat menambah, minimal 8 karakter."}</p>
            </div>
            <div>
              <label htmlFor="konfirmasi" className="label">Konfirmasi password</label>
              <input id="konfirmasi" name="konfirmasi" type="password" autoComplete="new-password" className="input" />
            </div>
            <p className="hint">Hak akses admin: produk, kategori, pesanan, informasi perusahaan, konten SEO.</p>
            <div className="flex gap-2">
              <SubmitButton className="btn-dark">Simpan admin</SubmitButton>
              {diubah && <Link href="/superadmin/karyawan" className="btn-outline">Batal</Link>}
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
