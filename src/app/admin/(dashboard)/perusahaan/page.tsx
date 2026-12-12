import { simpanPerusahaan } from "@/actions/admin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { getPerusahaan } from "@/lib/data";

// Wireframe A08 (Gambar 3.41) — atribut class Perusahaan.
export default async function PerusahaanAdminPage() {
  const p = await getPerusahaan();
  return (
    <div>
      <h1 className="h-page">Informasi perusahaan</h1>
      <p className="mt-1 text-sm text-stone-500">Ditampilkan pada halaman Tentang &amp; kontak dan Beranda. Kosongkan field yang datanya belum tersedia.</p>
      <ActionForm action={simpanPerusahaan} className="card-pad mt-6 max-w-3xl space-y-4">
        <h2 className="h-section">Profil publik</h2>
        <div>
          <label htmlFor="nama_perusahaan" className="label">Nama perusahaan *</label>
          <input id="nama_perusahaan" name="nama_perusahaan" defaultValue={p?.nama_perusahaan} required className="input" />
          <FieldError name="nama_perusahaan" />
        </div>
        <div>
          <label htmlFor="profil" className="label">Profil *</label>
          <textarea id="profil" name="profil" rows={5} defaultValue={p?.profil} required className="input" />
          <FieldError name="profil" />
        </div>
        <div>
          <label htmlFor="alamat" className="label">Alamat *</label>
          <textarea id="alamat" name="alamat" rows={2} defaultValue={p?.alamat} required className="input" />
          <FieldError name="alamat" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="no_telepon" className="label">Nomor telepon</label>
            <input id="no_telepon" name="no_telepon" defaultValue={p?.no_telepon ?? ""} placeholder="Belum diberikan" className="input" />
            <FieldError name="no_telepon" />
          </div>
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" defaultValue={p?.email ?? ""} placeholder="Belum diberikan" className="input" />
            <FieldError name="email" />
          </div>
        </div>
        <div>
          <label htmlFor="website" className="label">Website</label>
          <input id="website" name="website" defaultValue={p?.website ?? ""} placeholder="https://…" className="input" />
          <FieldError name="website" />
        </div>
        <SubmitButton className="btn-dark">Simpan informasi</SubmitButton>
      </ActionForm>
      <p className="hint mt-3">Logo, kontak footer, dan nama website diatur Superadmin pada menu Pengaturan website.</p>
    </div>
  );
}
