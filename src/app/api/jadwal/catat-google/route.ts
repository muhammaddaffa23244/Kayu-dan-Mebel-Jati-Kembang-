import { timingSafeEqual } from "node:crypto";
import { simpanCatatanHarian } from "@/lib/catatan-harian";

/*
 * [TAMBAHAN] Dipanggil jadwal harian Vercel (vercel.json → schedules.catat-google) pukul 09.00 WIB.
 * Hanya bisa dijalankan dengan kunci rahasia CRON_SECRET yang dikirim Vercel di header Authorization.
 */
export const dynamic = "force-dynamic";

function kunciCocok(header: string | null): boolean {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || rahasia.length < 16 || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${rahasia}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  if (!kunciCocok(request.headers.get("authorization"))) return new Response("Tidak diizinkan", { status: 401 });
  const hasil = await simpanCatatanHarian();
  // "Belum terhubung"/"belum mulai" bukan kegagalan jadwal, hanya belum ada yang dicatat.
  return Response.json(hasil, { status: hasil.ok || hasil.alasan !== "gagal" ? 200 : 502 });
}
