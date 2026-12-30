import { simpanCatatanHarian } from "@/lib/catatan-harian";
import { hariIniJakarta } from "@/lib/data-google";
import { kunciJadwalCocok } from "@/lib/kunci-jadwal";
import { terbitkanSeoTerjadwal } from "@/lib/seo-terjadwal";

/*
 * [TAMBAHAN] Dipanggil jadwal Vercel (vercel.json → schedules.catat-google) setiap jam, 24 jam sehari.
 * Tiap panggilan menulis ulang semua hari penuh sampai kemarin, jadi hari yang baru selesai langsung tercatat
 * lewat tengah malam dan angka yang masih bertambah di Google (Analytics, Search Console) ikut diperbarui.
 * Pada 14 Januari 2027 jalan pertama setelah 00.00 WIB juga mempublikasikan konten SEO (src/lib/seo-terjadwal.ts).
 * Hanya bisa dijalankan dengan kunci rahasia CRON_SECRET yang dikirim Vercel di header Authorization.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!kunciJadwalCocok(request.headers.get("authorization"))) return new Response("Tidak diizinkan", { status: 401 });
  const seo = await terbitkanSeoTerjadwal(hariIniJakarta()).catch((e: unknown) => ({
    terbit: 0,
    pesan: `Publikasi SEO otomatis gagal: ${e instanceof Error ? e.message : "galat"}`,
  }));
  const hasil = await simpanCatatanHarian();
  // "Belum terhubung"/"belum mulai" bukan kegagalan jadwal, hanya belum ada yang dicatat.
  return Response.json({ ...hasil, seo }, { status: hasil.ok || hasil.alasan !== "gagal" ? 200 : 502 });
}
