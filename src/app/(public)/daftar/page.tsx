import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { register } from "@/actions/auth";
import { AuthShell, CatatanGoogleDev, TombolGoogle } from "@/components/AuthShell";
import { ActionForm, FieldError } from "@/components/ui/ActionForm";
import { getSession } from "@/lib/auth";
import { safeNext } from "@/lib/form";
import { googleAktif } from "@/lib/google";
import { LangkahDaftar } from "./LangkahDaftar";
import { PasswordBaru } from "./PasswordBaru";

export const metadata: Metadata = { title: "Registrasi pelanggan", robots: { index: false } };

// Wireframe P04 (Gambar 3.23) — atribut sesuai class User: nama, email, password, no_hp, alamat, kode_pos.
export default async function DaftarPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  if (await getSession("user")) redirect("/");
  const next = safeNext(sp.next, "");

  return (
    <AuthShell aktif="daftar" next={next} judul="Buat akun pelanggan" subjudul="Sekali daftar, alamat Anda tersimpan untuk pesanan berikutnya.">
      <ActionForm action={register}>
        <input type="hidden" name="next" value={next} />
        <LangkahDaftar
          google={googleAktif() ? <TombolGoogle next={next || "/"} label="Daftar dengan Google" /> : <CatatanGoogleDev />}
          langkah1={
            <>
              <div className="@sm:col-span-2">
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
            </>
          }
          langkah2={
            <>
              {/* Alamat dan kode pos satu baris, supaya kotaknya tidak memanjang. */}
              <div className="grid gap-4 @sm:col-span-2 @sm:grid-cols-[1fr_7.5rem]">
                <div>
                  <label htmlFor="alamat" className="label">Alamat lengkap *</label>
                  <textarea id="alamat" name="alamat" rows={2} autoComplete="street-address" required placeholder="Jalan, RT/RW, kelurahan, kecamatan, kota" className="input" />
                  <FieldError name="alamat" />
                </div>
                <div>
                  <label htmlFor="kode_pos" className="label">Kode pos *</label>
                  <input id="kode_pos" name="kode_pos" inputMode="numeric" pattern="[0-9]{5}" maxLength={5} autoComplete="postal-code" required placeholder="5 digit" className="input" />
                  <FieldError name="kode_pos" />
                </div>
                <p className="hint -mt-2 @sm:col-span-2">Dipakai untuk pengantaran pesanan. Bisa diubah nanti di Akun saya.</p>
              </div>
              <PasswordBaru />
            </>
          }
        />
      </ActionForm>
    </AuthShell>
  );
}
