import { simpanCatatanHarian } from "@/lib/catatan-harian";
import { kunciJadwalCocok } from "@/lib/kunci-jadwal";
import { kirimRekapHarian } from "@/lib/rekap-email";

/*
 * [TAMBAHAN] Dipanggil jadwal Vercel (vercel.json → schedules.rekap-email) setiap pagi pukul 07.00 WIB.
 * Mengambil angka Google terbaru dulu, lalu mengirim email rekap kemarin ke Gmail pemilik.
 * Hanya bisa dijalankan dengan kunci rahasia CRON_SECRET yang dikirim Vercel di header Authorization.
 */
export const dynamic = "force-dynamic";
// Pertama kali bisa menyimpan PDF semua hari sejak 28 Des ke Drive sekaligus.
export const maxDuration = 120;

export async function GET(request: Request) {
  if (!kunciJadwalCocok(request.headers.get("authorization"))) return new Response("Tidak diizinkan", { status: 401 });
  const catat = await simpanCatatanHarian();
  const peringatan = !catat.ok && catat.alasan !== "belum_mulai" ? [`Pengambilan data pagi ini gagal: ${catat.pesan}`] : [];
  const email = await kirimRekapHarian({ peringatan });
  const gagal = !email.ok && email.alasan !== "di_luar_periode";
  return Response.json({ catat: catat.ok, email }, { status: gagal ? 502 : 200 });
}
