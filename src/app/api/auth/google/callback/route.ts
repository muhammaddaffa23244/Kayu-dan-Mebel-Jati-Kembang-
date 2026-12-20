import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession } from "@/lib/auth";
import { safeNext } from "@/lib/form";
import { queryOne } from "@/lib/db";
import { akunDariGoogle, ambilProfilGoogle, googleAktif } from "@/lib/google";
import { kirimNotif } from "@/lib/notif-server";

const GAGAL: Record<string, string> = {
  google_nonaktif: "Login Google belum diaktifkan. Masuk dengan email dan password dulu, ya.",
  google_batal: "Login dengan Google dibatalkan. Coba lagi bila ingin masuk dengan Google.",
  google_sesi: "Sesi login Google kedaluwarsa. Tekan tombol Google sekali lagi.",
  google_gagal: "Google tidak dapat dihubungi. Coba beberapa saat lagi atau masuk dengan email.",
};

export const dynamic = "force-dynamic";

function sama(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Google mengarahkan kembali ke sini dengan ?code=...&state=... */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const store = await cookies();
  const raw = store.get("jk_oauth")?.value;
  store.set("jk_oauth", "", { path: "/api/auth/google", maxAge: 0 });

  let simpanan: { s?: string; n?: string } = {};
  try {
    simpanan = raw ? JSON.parse(raw) : {};
  } catch {
    simpanan = {};
  }
  const next = safeNext(simpanan.n ?? "", "/");
  const ke = async (galat: string) => {
    await kirimNotif({ nada: "peringatan", judul: "Gagal masuk dengan Google", pesan: GAGAL[galat] });
    return `/masuk?galat=${galat}&next=${encodeURIComponent(next)}`;
  };

  if (!googleAktif()) redirect(await ke("google_nonaktif"));
  if (url.searchParams.get("error")) redirect(await ke("google_batal"));
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!simpanan.s || !state || !code || !sama(simpanan.s, state)) redirect(await ke("google_sesi"));

  let hasil: { idUser: number; perluLengkapi: boolean };
  try {
    hasil = await akunDariGoogle(await ambilProfilGoogle(code));
  } catch (err) {
    console.error("[login google]", err);
    redirect(await ke("google_gagal"));
  }

  await createSession("user", hasil.idUser);
  const akun = await queryOne<{ nama: string }>(`SELECT nama FROM "user" WHERE id_user = ?`, [hasil.idUser]);
  const sapaan = akun?.nama ? `, ${akun.nama.split(" ")[0]}` : "";
  await kirimNotif(
    hasil.perluLengkapi
      ? { nada: "peringatan", judul: `Selamat datang${sapaan}!`, pesan: "Lengkapi nomor HP dan alamat agar pesanan bisa dikirim." }
      : { nada: "sukses", judul: "Berhasil masuk dengan Google", pesan: `Selamat datang kembali${sapaan}! Selamat berbelanja.` },
  );
  redirect(hasil.perluLengkapi ? `/akun?lengkapi=1&next=${encodeURIComponent(next)}` : next);
}
