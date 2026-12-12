import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/form";
import { buatUrlLoginGoogle, googleAktif } from "@/lib/google";

export const dynamic = "force-dynamic";

/** Memulai "Masuk dengan Google": menyimpan state anti-CSRF lalu mengarahkan ke Google. */
export async function GET(request: Request) {
  const next = safeNext(new URL(request.url).searchParams.get("next") ?? "", "/");
  if (!googleAktif()) redirect(`/masuk?galat=google_nonaktif&next=${encodeURIComponent(next)}`);

  const state = crypto.randomBytes(24).toString("base64url");
  (await cookies()).set("jk_oauth", JSON.stringify({ s: state, n: next }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  });
  redirect(buatUrlLoginGoogle(state));
}
