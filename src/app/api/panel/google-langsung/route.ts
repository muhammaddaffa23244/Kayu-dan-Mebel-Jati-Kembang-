import { getStaff } from "@/lib/auth";
import { ambilDataLangsung } from "@/lib/data-google";

/*
 * [TAMBAHAN] Angka Google langsung (GA4 Realtime, GA4 hari ini, Search Console terbaru) untuk kartu
 * "Sedang berlangsung" di dashboard Admin dan Superadmin. Dibaca ulang oleh browser setiap menit.
 * Sengaja di luar /admin dan /superadmin: pembacaan otomatis ini tidak dihitung sebagai aktivitas staf,
 * jadi sesi tetap berakhir setelah 2 jam tidak dipakai.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getStaff())) return Response.json({ status: "gagal", pesan: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 });
  const data = await ambilDataLangsung();
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
