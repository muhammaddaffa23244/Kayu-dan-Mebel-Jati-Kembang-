import crypto from "node:crypto";
import { revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { TAG_DATA_GOOGLE } from "@/lib/data-google";
import { tukarDanSimpan } from "@/lib/google-hubung";
import { kirimNotif } from "@/lib/notif-server";

/** [TAMBAHAN] Google mengarahkan kembali ke sini setelah Superadmin memberi izin baca. */
export const dynamic = "force-dynamic";

const PESAN: Record<string, string> = {
  batal: "Izin dibatalkan. Tekan Hubungkan akun Google lagi bila ingin melanjutkan.",
  sesi: "Sesi menghubungkan kedaluwarsa. Tekan Hubungkan akun Google sekali lagi.",
  izin_kurang: "Centang kedua izin (Search Console dan Analytics) di layar Google, lalu coba lagi.",
  tanpa_refresh: "Google tidak memberi izin jangka panjang. Coba lagi; bila berulang, cabut akses Jati Kembang di myaccount.google.com/permissions lalu hubungkan ulang.",
  gagal: "Google tidak dapat dihubungi. Coba beberapa saat lagi.",
};

function sama(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export async function GET(request: Request) {
  if (!(await getSession("superadmin"))) redirect("/staf/login?peran=superadmin");
  const url = new URL(request.url);
  const store = await cookies();
  const state = store.get("jk_hubung_google")?.value ?? "";
  store.set("jk_hubung_google", "", { path: "/superadmin/hubungkan-google", maxAge: 0 });

  const gagal = async (k: string) => {
    await kirimNotif({ nada: "peringatan", judul: "Akun Google belum terhubung", pesan: PESAN[k] });
    redirect("/superadmin/monitoring-seo");
  };
  if (url.searchParams.get("error")) return gagal("batal");
  const code = url.searchParams.get("code");
  if (!code || !state || !sama(state, url.searchParams.get("state") ?? "")) return gagal("sesi");

  const hasil = await tukarDanSimpan(code);
  if (!hasil.ok) return gagal(hasil.alasan);
  revalidateTag(TAG_DATA_GOOGLE, { expire: 0 });
  await kirimNotif(
    hasil.bisaEmail && hasil.bisaDrive
      ? { nada: "sukses", judul: "Akun Google terhubung", pesan: `Data dibaca dengan akun ${hasil.email || "Google"}. Setiap pagi pukul 07.00 rekap PDF dikirim ke alamat itu dan disimpan di Google Drive.` }
      : hasil.bisaEmail
        ? { nada: "peringatan", judul: "Akun Google terhubung, PDF belum masuk Drive", pesan: "Izin Google Drive tidak dicentang. Email rekap tetap dikirim dengan lampiran PDF; tekan Hubungkan ulang dan centang izin Drive bila ingin salinannya di Drive." }
        : { nada: "peringatan", judul: "Akun Google terhubung, email rekap belum aktif", pesan: "Izin Gmail tidak dicentang. Tekan Hubungkan ulang dan centang izin kirim email bila ingin menerima rekap pagi." },
  );
  redirect("/superadmin/monitoring-seo");
}
