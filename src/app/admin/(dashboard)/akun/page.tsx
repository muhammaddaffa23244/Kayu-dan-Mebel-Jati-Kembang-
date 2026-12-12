import type { Metadata } from "next";
import Link from "next/link";
import { simpanProfilStaf, ubahPasswordStaf } from "@/actions/admin";
import { PasswordBaru } from "@/app/(public)/daftar/PasswordBaru";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Akun saya" };

// [TAMBAHAN] Akun saya untuk staf: Admin (karyawan) dan Superadmin (owner) mengubah nama & password sendiri.
export default async function AkunStafPage() {
  const staf = await requireStaff();
  const owner = staf.role === "superadmin";
  return (
    <div>
      <h1 className="h-page">Akun saya</h1>
      <p className="mt-1 text-sm text-stone-500">
        Masuk sebagai {owner ? "Superadmin (owner)" : "Admin (karyawan)"}. Ubah nama yang tampil di panel dan password login Anda.
      </p>

      <div className="mt-6 grid max-w-4xl gap-6 lg:grid-cols-2">
        <section className="card-pad h-fit">
          <h2 className="h-section">Profil</h2>
          <ActionForm action={simpanProfilStaf} className="mt-4 space-y-4">
            <div>
              <label htmlFor="nama" className="label">Nama *</label>
              <input id="nama" name="nama" defaultValue={staf.nama} maxLength={100} required className="input" />
              <FieldError name="nama" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email login</label>
              <input id="email" value={staf.email} readOnly className="input bg-kayu-50 text-stone-600" />
              <p className="hint">
                {owner ? "Email owner tidak diubah dari panel." : "Email karyawan hanya dapat diubah oleh owner melalui menu Admin / karyawan."}
              </p>
            </div>
            <SubmitButton className="btn-dark">Simpan nama</SubmitButton>
          </ActionForm>
        </section>

        <section className="card-pad h-fit">
          <h2 className="h-section">Ganti password</h2>
          <ActionForm action={ubahPasswordStaf} className="mt-4 space-y-4" resetOnSuccess>
            <div>
              <label htmlFor="password_lama" className="label">Password lama *</label>
              <PasswordInput id="password_lama" name="password_lama" autoComplete="current-password" />
              <FieldError name="password_lama" />
            </div>
            <PasswordBaru labelPassword="Password baru" labelKonfirmasi="Konfirmasi password baru" />
            <SubmitButton className="btn-outline">Ganti password</SubmitButton>
          </ActionForm>
          {!owner && (
            <p className="hint mt-4">Lupa password lama? Minta owner mengatur ulang dari menu Admin / karyawan.</p>
          )}
        </section>
      </div>
      {owner && (
        <p className="mt-6 text-sm text-stone-600">
          Pengaturan website lainnya ada di <Link href="/superadmin/pengaturan" className="link">Superadmin → Pengaturan website</Link>.
        </p>
      )}
    </div>
  );
}
