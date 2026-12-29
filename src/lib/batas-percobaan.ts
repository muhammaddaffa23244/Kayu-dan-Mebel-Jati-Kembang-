import "server-only";
import { headers } from "next/headers";
import { execute, queryOne } from "@/lib/db";

/**
 * Pembatas percobaan untuk form publik (lacak pesanan khusus, kirim pesanan khusus tamu).
 * Memakai tabel percobaan_login yang sama dengan pembatas login, dengan awalan kunci per form,
 * jadi tidak perlu tabel baru. Bila tabel tidak bisa dipakai, cadangannya catatan di memori server.
 */
const memori = new Map<string, number[]>();

/** Alamat IP pengunjung dari header proxy Vercel; "lokal" saat dijalankan tanpa proxy. */
export async function ipPengunjung(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "lokal";
  return ip.slice(0, 64);
}

function catatanMemori(kunci: string, menit: number): number[] {
  const batas = Date.now() - menit * 60_000;
  const daftar = (memori.get(kunci) ?? []).filter((t) => t > batas);
  memori.set(kunci, daftar);
  return daftar;
}

/** true bila kunci ini sudah mencapai `maks` percobaan dalam `menit` terakhir. */
export async function sudahMelewatiBatas(kunci: string, maks: number, menit: number): Promise<boolean> {
  try {
    const r = await queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM percobaan_login WHERE kunci = ? AND waktu > now() - make_interval(mins => ?)`,
      [kunci, menit],
    );
    return Number(r?.n ?? 0) >= maks;
  } catch {
    return catatanMemori(kunci, menit).length >= maks;
  }
}

export async function catatPercobaan(kunci: string): Promise<void> {
  try {
    await execute(`INSERT INTO percobaan_login (kunci) VALUES (?)`, [kunci]);
  } catch {
    catatanMemori(kunci, 24 * 60).push(Date.now());
    if (memori.size > 5000) memori.clear();
  }
}
