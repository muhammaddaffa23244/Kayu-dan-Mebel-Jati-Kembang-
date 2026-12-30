import { simpanCatatanHarian } from "@/lib/catatan-harian";
import { kunciJadwalCocok } from "@/lib/kunci-jadwal";
import { simpanRekapHarian } from "@/lib/rekap-harian";

/*
 * [TAMBAHAN] Dipanggil jadwal Vercel (vercel.json → schedules.rekap-drive) setiap hari pukul 23.59 WIB.
 * Mengambil angka Google terbaru sampai hari ini dulu, lalu menyimpan PDF rekap ke Google Drive pemilik (tanpa email).
 * Hanya bisa dijalankan dengan kunci rahasia CRON_SECRET yang dikirim Vercel di header Authorization.
 */
export const dynamic = "force-dynamic";
// Pertama kali bisa menyimpan PDF semua hari sejak 28 Des ke Drive sekaligus.
export const maxDuration = 120;

export async function GET(request: Request) {
  if (!kunciJadwalCocok(request.headers.get("authorization"))) return new Response("Tidak diizinkan", { status: 401 });
  const catat = await simpanCatatanHarian({ sampaiHariIni: true });
  const peringatan = !catat.ok && catat.alasan !== "belum_mulai" ? [`Pengambilan data malam ini gagal: ${catat.pesan}`] : [];
  const rekap = await simpanRekapHarian(peringatan);
  const gagal = !rekap.ok && rekap.alasan !== "di_luar_periode";
  return Response.json({ catat: catat.ok, rekap }, { status: gagal ? 502 : 200 });
}
