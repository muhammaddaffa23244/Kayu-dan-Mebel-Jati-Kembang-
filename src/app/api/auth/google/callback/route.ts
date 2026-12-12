import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession } from "@/lib/auth";
import { safeNext } from "@/lib/form";
import { akunDariGoogle, ambilProfilGoogle, googleAktif } from "@/lib/google";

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
  const ke = (galat: string) => `/masuk?galat=${galat}&next=${encodeURIComponent(next)}`;

  if (!googleAktif()) redirect(ke("google_nonaktif"));
  if (url.searchParams.get("error")) redirect(ke("google_batal"));
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  if (!simpanan.s || !state || !code || !sama(simpanan.s, state)) redirect(ke("google_sesi"));

  let hasil: { idUser: number; perluLengkapi: boolean };
  try {
    hasil = await akunDariGoogle(await ambilProfilGoogle(code));
  } catch (err) {
    console.error("[login google]", err);
    redirect(ke("google_gagal"));
  }

  await createSession("user", hasil.idUser);
  redirect(hasil.perluLengkapi ? `/akun?lengkapi=1&next=${encodeURIComponent(next)}` : next);
}
