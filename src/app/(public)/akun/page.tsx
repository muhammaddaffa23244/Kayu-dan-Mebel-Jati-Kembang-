import Link from "next/link";
import type { Metadata } from "next";
import { simpanProfil, ubahPasswordPelanggan } from "@/actions/auth";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { GoogleLogo, Icon } from "@/components/ui/Icon";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Breadcrumb, Notice } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { safeNext } from "@/lib/form";
import { PASSWORD_GOOGLE } from "@/lib/google";
import { PasswordBaru } from "../daftar/PasswordBaru";

export const metadata: Metadata = { title: "Akun saya", robots: { index: false } };

type Props = { searchParams: Promise<{ lengkapi?: string; next?: string }> };

// [TAMBAHAN] Data diri pelanggan (atribut class User) yang dipakai sebagai
// "alamat tersimpan" pada checkout (Wireframe P07).
export default async function AkunPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await requireUser("/akun");
  const akun = await queryOne<{ nama: string; email: string; no_hp: string; alamat: string; kode_pos: string; password: string; google_id: string | null }>(
    `SELECT nama, email, no_hp, alamat, kode_pos, password, google_id FROM "user" WHERE id_user = ?`,
    [user.id],
  );
  const next = safeNext(sp.next, "");
  const belumLengkap = !akun?.no_hp || !akun?.alamat || !akun?.kode_pos;
  const tanpaPassword = akun?.password.startsWith(PASSWORD_GOOGLE) ?? false;

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Akun saya" }]} />
      <div className="flex flex-wrap items-center gap-4">
        <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-kayu-900 font-display text-2xl font-bold text-madu-300">
          {akun?.nama.charAt(0).toUpperCase()}
        </span>
        <div>
          <h1 className="h-page">Akun saya</h1>
          <p className="text-sm text-stone-600">{akun?.email}</p>
        </div>
        <Link href="/pesanan-saya" className="btn-outline ml-auto"><Icon name="paket" className="h-4 w-4" /> Pesanan saya</Link>
      </div>

      {(sp.lengkapi || belumLengkap) && belumLengkap && (
        <div className="mt-6">
          <Notice tone="peringatan">
            Lengkapi nomor HP, alamat, dan kode pos terlebih dahulu. Data ini diperlukan untuk checkout dan pengantaran pesanan.
          </Notice>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <h2 className="h-section">Data diri</h2>
          <p className="mb-4 mt-1 text-sm text-stone-600">Dipakai sebagai alamat tersimpan saat checkout pengantaran.</p>
          <ActionForm action={simpanProfil} className="grid gap-4 sm:grid-cols-2">
            {next && <input type="hidden" name="next" value={next} />}
            <div>
              <label htmlFor="nama" className="label">Nama *</label>
              <input id="nama" name="nama" defaultValue={akun?.nama} autoComplete="name" required maxLength={100} className="input" />
              <FieldError name="nama" />
            </div>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" value={akun?.email} readOnly disabled className="input bg-kayu-50" />
              <p className="hint">Email dipakai untuk login dan tidak dapat diubah.</p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="no_hp" className="label">Nomor HP *</label>
              <input id="no_hp" name="no_hp" type="tel" defaultValue={akun?.no_hp} autoComplete="tel" required placeholder="08xxxxxxxxxx" className="input" />
              <FieldError name="no_hp" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="alamat" className="label">Alamat *</label>
              <textarea id="alamat" name="alamat" rows={3} defaultValue={akun?.alamat} autoComplete="street-address" required placeholder="Nama jalan, RT/RW, kelurahan, kecamatan, kota" className="input" />
              <FieldError name="alamat" />
            </div>
            <div>
              <label htmlFor="kode_pos" className="label">Kode pos *</label>
              <input id="kode_pos" name="kode_pos" defaultValue={akun?.kode_pos} inputMode="numeric" maxLength={5} autoComplete="postal-code" required placeholder="5 digit" className="input" />
              <FieldError name="kode_pos" />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton className="btn-dark">{next ? "Simpan dan lanjutkan" : "Simpan data diri"}</SubmitButton>
            </div>
          </ActionForm>
        </section>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="h-section">{tanpaPassword ? "Buat password" : "Ganti password"}</h2>
            {tanpaPassword && (
              <p className="mt-1 text-sm text-stone-600">Akun ini dibuat dengan Google. Buat password agar juga bisa masuk dengan email.</p>
            )}
            <ActionForm action={ubahPasswordPelanggan} className="mt-4 space-y-4" resetOnSuccess>
              {!tanpaPassword && (
                <div>
                  <label htmlFor="password_lama" className="label">Password lama *</label>
                  <PasswordInput id="password_lama" name="password_lama" autoComplete="current-password" />
                  <FieldError name="password_lama" />
                </div>
              )}
              <PasswordBaru labelPassword="Password baru" labelKonfirmasi="Konfirmasi password baru" />
              <SubmitButton className="btn-outline">{tanpaPassword ? "Buat password" : "Ganti password"}</SubmitButton>
            </ActionForm>
          </section>

          <section className="card flex items-center gap-3 p-5 text-sm">
            <GoogleLogo className="h-6 w-6 shrink-0" />
            <p className="text-stone-600">
              {akun?.google_id ? "Akun Google tertaut. Anda dapat masuk dengan tombol Google." : "Belum tertaut dengan Google. Masuk dengan Google memakai email yang sama untuk menautkan."}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
