import Link from "next/link";
import { hapusUser, simpanUser } from "@/actions/superadmin";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";

type Props = { searchParams: Promise<{ q?: string; ubah?: string; pesan?: string; galat?: string }> };

// Wireframe S04 (Gambar 3.47) — atribut class User: nama, email, password, no_hp, alamat, kode_pos.
export default async function KelolaPelangganPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const users = await query<{ id_user: number; nama: string; email: string; no_hp: string; alamat: string; kode_pos: string; pesanan: number }>(
    `SELECT u.id_user, u.nama, u.email, u.no_hp, u.alamat, u.kode_pos,
            (SELECT COUNT(*) FROM pesanan p WHERE p.id_user = u.id_user) AS pesanan
     FROM "user" u ${q ? "WHERE u.nama ILIKE ? OR u.email ILIKE ?" : ""} ORDER BY u.id_user DESC LIMIT 200`,
    q ? [`%${q}%`, `%${q}%`] : [],
  );
  const diubah = sp.ubah ? users.find((u) => u.id_user === Number(sp.ubah)) ?? null : null;

  return (
    <div>
      <h1 className="h-page">Kelola user / pelanggan</h1>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <form method="get" className="flex items-end gap-2">
        <div className="flex-1">
          <label htmlFor="q" className="label">Cari pelanggan</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nama / email…" className="input" />
        </div>
        <button type="submit" className="btn-outline">Cari</button>
      </form>

      {users.length === 0 ? (
        <div className="mt-4"><EmptyState title="Belum ada pelanggan." /></div>
      ) : (
        <div className="table-wrap mt-4 bg-white">
          <table className="table">
            <thead><tr><th>Nama</th><th>Email</th><th>Nomor HP</th><th>Alamat / kode pos</th><th>Pesanan</th><th>Aksi</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id_user}>
                  <td>{u.nama}</td>
                  <td>{u.email}</td>
                  <td>{u.no_hp}</td>
                  <td className="max-w-xs">{u.alamat} / {u.kode_pos}</td>
                  <td>{u.pesanan}</td>
                  <td>
                    <div className="flex gap-2">
                      <Link href={`/superadmin/pelanggan?ubah=${u.id_user}#form`} className="btn-outline btn-sm">Ubah</Link>
                      <form action={hapusUser}>
                        <input type="hidden" name="id_user" value={u.id_user} />
                        <ConfirmButton message={`Hapus akun "${u.nama}"? Akun yang memiliki riwayat pesanan tidak dapat dihapus.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section id="form" className="card-pad mt-6 max-w-3xl scroll-mt-4">
        <h2 className="h-section mb-3">{diubah ? "Ubah pelanggan" : "Tambah pelanggan"}</h2>
        <ActionForm key={diubah?.id_user ?? "baru"} action={simpanUser} className="grid gap-3 sm:grid-cols-2">
          {diubah && <input type="hidden" name="id_user" value={diubah.id_user} />}
          <div>
            <label htmlFor="nama" className="label">Nama *</label>
            <input id="nama" name="nama" defaultValue={diubah?.nama} required className="input" />
          </div>
          <div>
            <label htmlFor="email" className="label">Email *</label>
            <input id="email" name="email" type="email" defaultValue={diubah?.email} required className="input" />
          </div>
          <div>
            <label htmlFor="no_hp" className="label">Nomor HP *</label>
            <input id="no_hp" name="no_hp" defaultValue={diubah?.no_hp} required className="input" />
          </div>
          <div>
            <label htmlFor="kode_pos" className="label">Kode pos *</label>
            <input id="kode_pos" name="kode_pos" defaultValue={diubah?.kode_pos} maxLength={5} required className="input" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="alamat" className="label">Alamat *</label>
            <textarea id="alamat" name="alamat" rows={2} defaultValue={diubah?.alamat} required className="input" />
          </div>
          <div>
            <label htmlFor="password" className="label">Password {diubah ? "" : "*"}</label>
            <input id="password" name="password" type="password" autoComplete="new-password" className="input" />
            <p className="hint">{diubah ? "Biarkan kosong bila tidak diganti." : "Wajib saat menambah."}</p>
          </div>
          <div>
            <label htmlFor="konfirmasi" className="label">Konfirmasi password</label>
            <input id="konfirmasi" name="konfirmasi" type="password" autoComplete="new-password" className="input" />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <SubmitButton className="btn-dark">Simpan pelanggan</SubmitButton>
            {diubah && <Link href="/superadmin/pelanggan" className="btn-outline">Batal</Link>}
          </div>
        </ActionForm>
      </section>
    </div>
  );
}
