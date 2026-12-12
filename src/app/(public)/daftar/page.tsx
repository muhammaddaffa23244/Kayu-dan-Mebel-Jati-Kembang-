import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { register } from "@/actions/auth";
import { AuthShell, CatatanGoogleDev, TombolGoogle } from "@/components/AuthShell";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { getSession } from "@/lib/auth";
import { safeNext } from "@/lib/form";
import { googleAktif } from "@/lib/google";
import { PasswordBaru } from "./PasswordBaru";

export const metadata: Metadata = { title: "Registrasi pelanggan", robots: { index: false } };

// Wireframe P04 (Gambar 3.23) — atribut sesuai class User: nama, email, password, no_hp, alamat, kode_pos.
export default async function DaftarPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  if (await getSession("user")) redirect("/");
  const next = safeNext(sp.next, "");

  return (
    <AuthShell judul="Registrasi pelanggan" subjudul="Buat akun untuk menyimpan alamat, checkout, melihat status pesanan, dan memberi ulasan.">
      {googleAktif() ? <TombolGoogle next={next || "/"} label="Daftar dengan Google" /> : <CatatanGoogleDev />}
      <ActionForm action={register} className="grid gap-4 sm:grid-cols-2">
        <input type="hidden" name="next" value={next} />
        <div className="sm:col-span-2">
          <label htmlFor="nama" className="label">Nama lengkap *</label>
          <input id="nama" name="nama" autoComplete="name" required maxLength={100} placeholder="Nama sesuai penerima pesanan" className="input" />
          <FieldError name="nama" />
        </div>
        <div>
          <label htmlFor="email" className="label">Email *</label>
          <input id="email" name="email" type="email" autoComplete="email" required placeholder="nama@email.com" className="input" />
          <FieldError name="email" />
        </div>
        <div>
          <label htmlFor="no_hp" className="label">Nomor HP *</label>
          <input id="no_hp" name="no_hp" type="tel" autoComplete="tel" required placeholder="08xxxxxxxxxx" className="input" />
          <FieldError name="no_hp" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="alamat" className="label">Alamat lengkap *</label>
          <textarea id="alamat" name="alamat" rows={3} autoComplete="street-address" required placeholder="Nama jalan, RT/RW, kelurahan, kecamatan, kota" className="input" />
          <FieldError name="alamat" />
          <p className="hint">Dipakai sebagai alamat pengantaran tersimpan; dapat diubah di Akun saya.</p>
        </div>
        <div>
          <label htmlFor="kode_pos" className="label">Kode pos *</label>
          <input id="kode_pos" name="kode_pos" inputMode="numeric" pattern="[0-9]{5}" maxLength={5} autoComplete="postal-code" required placeholder="5 digit" className="input" />
          <FieldError name="kode_pos" />
        </div>
        <div className="hidden sm:block" />
        <PasswordBaru />
        <div className="sm:col-span-2">
          <SubmitButton className="btn-dark btn-lg w-full">Buat akun</SubmitButton>
        </div>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-stone-600">
        Sudah punya akun?{" "}
        <Link href={`/masuk${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">Masuk →</Link>
      </p>
    </AuthShell>
  );
}
