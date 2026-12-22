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
import { fotoProfil } from "@/lib/profil";
import { SESI_PELANGGAN_HARI } from "@/lib/sesi-token-batas";
import { PasswordBaru } from "../daftar/PasswordBaru";
import { FotoProfil } from "./FotoProfil";

export const metadata: Metadata = { title: "Akun saya", robots: { index: false } };

type Props = { searchParams: Promise<{ lengkapi?: string; next?: string }> };

// [TAMBAHAN] Data diri pelanggan (atribut class User) yang dipakai sebagai
// "alamat tersimpan" pada checkout (Wireframe P07).
export default async function AkunPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await requireUser("/akun");
  const akun = await queryOne<{
    nama: string;
    email: string;
    no_hp: string;
    alamat: string;
    kode_pos: string;
    password: string;
    google_id: string | null;
    foto: string | null;
    foto_google: string | null;
  }>(
    `SELECT nama, email, no_hp, alamat, kode_pos, password, google_id, foto, foto_google FROM "user" WHERE id_user = ?`,
    [user.id],
  );
  const next = safeNext(sp.next, "");
  const belumLengkap = !akun?.no_hp || !akun?.alamat || !akun?.kode_pos;
  const tanpaPassword = akun?.password.startsWith(PASSWORD_GOOGLE) ?? false;
  const foto = fotoProfil(akun);
  const lengkap = [akun?.nama, akun?.no_hp, akun?.alamat, akun?.kode_pos].filter(Boolean).length;

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Akun saya" }]} />
      {/* Kartu profil: foto (Google / unggahan / inisial), nama, status akun */}
      <section className="card relative overflow-hidden" aria-label="Profil">
        <div aria-hidden className="sidebar-jati absolute inset-x-0 top-0 h-24 border-r-0 sm:h-28" />
        <div className="relative flex flex-col items-center gap-5 px-5 pt-10 pb-6 sm:flex-row sm:items-start sm:gap-7 sm:px-8 sm:pt-12">
          <FotoProfil nama={akun?.nama ?? ""} src={foto.src} sumber={foto.sumber} adaGoogle={Boolean(akun?.foto_google)} />
          <div className="min-w-0 flex-1 text-center sm:pt-[4.75rem] sm:text-left">
            <h1 className="h-page truncate">Akun saya</h1>
            <p className="mt-1 truncate text-lg font-semibold text-kayu-900">{akun?.nama}</p>
            <p className="truncate text-sm text-stone-600">{akun?.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              {akun?.google_id && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-stone-700 ring-1 ring-kayu-100">
                  <GoogleLogo className="h-3.5 w-3.5" /> Tertaut Google
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${
                  belumLengkap ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-green-50 text-green-800 ring-green-200"
                }`}
              >
                <Icon name={belumLengkap ? "jam" : "centang"} className="h-3.5 w-3.5" aria-hidden />
                {belumLengkap ? `Data diri ${lengkap}/4 terisi` : "Data diri lengkap"}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:mt-[5.25rem] sm:flex-col">
            <Link href="/pesanan-saya" className="btn-outline"><Icon name="paket" className="h-4 w-4" /> Pesanan saya</Link>
            <Link href="/pesanan-khusus" className="btn-outline"><Icon name="penggaris" className="h-4 w-4" /> Pesanan khusus</Link>
          </div>
        </div>
      </section>

      {(sp.lengkapi || belumLengkap) && belumLengkap && (
        <div className="mt-6">
          <Notice tone="peringatan">
            Lengkapi nomor HP, alamat, dan kode pos terlebih dahulu. Data ini diperlukan untuk checkout dan pengantaran pesanan.
          </Notice>
        </div>
      )}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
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

          {/* Pengingat keamanan: isinya mengikuti aturan yang berlaku (actions/auth.ts, lib/sesi-token.ts). */}
          <section className="card p-6" aria-labelledby="judul-keamanan">
            <h2 id="judul-keamanan" className="h-section flex items-center gap-2">
              <Icon name="perisai" className="h-5 w-5 text-kayu-600" aria-hidden /> Keamanan akun
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-stone-600">
              <li className="flex gap-2.5"><Icon name="kunci" className="mt-0.5 h-4 w-4 shrink-0 text-kayu-500" aria-hidden />Setelah 5 kali salah password, login dengan email ini dikunci selama 15 menit.</li>
              <li className="flex gap-2.5"><Icon name="jam" className="mt-0.5 h-4 w-4 shrink-0 text-kayu-500" aria-hidden />Anda tetap masuk di perangkat ini sampai {SESI_PELANGGAN_HARI} hari, kecuali menekan Keluar.</li>
              <li className="flex gap-2.5"><Icon name="keluar" className="mt-0.5 h-4 w-4 shrink-0 text-kayu-500" aria-hidden />Memakai HP atau komputer orang lain? Tekan Keluar setelah selesai berbelanja.</li>
            </ul>
            <p role="note" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
              Jangan bagikan password akun ke siapa pun. Bila password mungkin diketahui orang lain, segera ganti di sini.
            </p>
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
