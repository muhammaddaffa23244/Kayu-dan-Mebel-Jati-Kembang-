import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { googleAktif } from "@/lib/google";
import { buatUrlHubung } from "@/lib/google-hubung";
import { kirimNotif } from "@/lib/notif-server";

/** [TAMBAHAN] Superadmin memulai "Hubungkan akun Google" untuk data Search Console & Analytics. */
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getSession("superadmin"))) redirect("/staf/login?peran=superadmin");
  if (!googleAktif()) {
    await kirimNotif({ nada: "peringatan", judul: "Login Google belum diaktifkan", pesan: "GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET belum diisi." });
    redirect("/superadmin/monitoring-seo");
  }
  const state = crypto.randomBytes(24).toString("base64url");
  (await cookies()).set("jk_hubung_google", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/superadmin/hubungkan-google",
    maxAge: 600,
  });
  redirect(buatUrlHubung(state));
}
