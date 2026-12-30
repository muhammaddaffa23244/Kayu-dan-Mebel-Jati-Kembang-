import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * [TAMBAHAN] Jadwal Vercel mengirim header `Authorization: Bearer <CRON_SECRET>`.
 * Rute /api/jadwal/* hanya berjalan bila kunci itu cocok, jadi orang luar tidak bisa memicunya.
 */
export function kunciJadwalCocok(header: string | null): boolean {
  const rahasia = process.env.CRON_SECRET;
  if (!rahasia || rahasia.length < 16 || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${rahasia}`);
  return a.length === b.length && timingSafeEqual(a, b);
}
