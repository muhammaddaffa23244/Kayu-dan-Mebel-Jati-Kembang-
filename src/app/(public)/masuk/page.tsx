import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { login } from "@/actions/auth";
import { AuthShell, CatatanGoogleDev, PESAN_GALAT_GOOGLE, TombolGoogle } from "@/components/AuthShell";
import { cookies } from "next/headers";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Notice } from "@/components/ui/Ui";
import { getSession, getStaff } from "@/lib/auth";
import { safeNext } from "@/lib/form";
import { googleAktif } from "@/lib/google";

export const metadata: Metadata = { title: "Masuk pelanggan", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string; terdaftar?: string; galat?: string }> };

// Wireframe P05 (Gambar 3.22)
export default async function MasukPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "/");
  if (await getSession("user")) redirect(next);
  const staff = await getStaff();
  const alasan = next.startsWith("/produk/")
    ? "Silakan masuk terlebih dahulu untuk menambahkan produk ke keranjang."
    : next === "/checkout" || next === "/keranjang"
      ? "Silakan masuk terlebih dahulu untuk melihat keranjang dan melanjutkan checkout."
      : next.startsWith("/pesanan-saya") || next.startsWith("/pembayaran") || next.startsWith("/invoice")
        ? "Silakan masuk terlebih dahulu untuk melihat pesanan Anda."
        : next.startsWith("/akun")
          ? "Silakan masuk terlebih dahulu untuk membuka akun Anda."
          : null;
  const galat = sp.galat ? PESAN_GALAT_GOOGLE[sp.galat] : undefined;
  // Diisi otomatis setelah registrasi (cookie dari action register).
  const emailBaru = sp.terdaftar ? ((await cookies()).get("jk_email_baru")?.value ?? "") : "";

  return (
    <AuthShell judul="Login pelanggan" subjudul="Masuk untuk melanjutkan belanja, melihat pesanan, dan memberi ulasan.">
      <div className="space-y-3">
        {galat && <Notice tone="bahaya">{galat}</Notice>}
        {alasan && !sp.terdaftar && !galat && <Notice tone="peringatan">{alasan}</Notice>}
        {sp.terdaftar && <Notice tone="sukses">Akun berhasil dibuat. Silakan masukkan password untuk masuk.</Notice>}
      </div>
      <div className={galat || alasan || sp.terdaftar ? "mt-5" : ""}>
        {googleAktif() ? <TombolGoogle next={next} label="Masuk dengan Google" /> : <CatatanGoogleDev />}
        <ActionForm action={login} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required placeholder="nama@email.com" defaultValue={emailBaru} className="input" />
            <FieldError name="email" />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <PasswordInput id="password" name="password" autoComplete="current-password" autoFocus={Boolean(emailBaru)} />
            <FieldError name="password" />
          </div>
          <SubmitButton className="btn-dark btn-lg w-full">Masuk pelanggan</SubmitButton>
        </ActionForm>
      </div>
      <p className="mt-6 text-center text-sm text-stone-600">
        Belum memiliki akun?{" "}
        <Link href={`/daftar${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">Daftar →</Link>
      </p>

      <div className="mt-8 rounded-lg border border-kayu-100 bg-kayu-50 p-4 text-sm text-stone-600">
        <p className="font-semibold text-kayu-950">Karyawan atau owner Jati Kembang?</p>
        {staff ? (
          <p className="mt-1">
            Anda sedang masuk sebagai {staff.role === "superadmin" ? "owner" : "karyawan"} ({staff.nama}).{" "}
            <Link href={staff.role === "superadmin" ? "/superadmin" : "/admin"} className="link">Buka panel →</Link>
          </p>
        ) : (
          <p className="mt-1">
            Halaman ini khusus pelanggan. Admin dan superadmin masuk lewat{" "}
            <Link href="/staf/login" className="link">Login staf</Link>.
          </p>
        )}
      </div>
    </AuthShell>
  );
}
