import crypto from "node:crypto";
import { SESI_PELANGGAN_HARI, STAF_IDLE_MENIT, STAF_MAKS_JAM } from "./sesi-token-batas";

export { SESI_PELANGGAN_HARI, STAF_IDLE_MENIT, STAF_MAKS_JAM, STAF_SEGARKAN_DETIK } from "./sesi-token-batas";

/*
 * Token sesi yang ditandatangani HMAC-SHA256. Dipakai oleh lib/auth.ts (halaman & server action)
 * dan oleh src/proxy.ts (memperpanjang sesi staf yang masih aktif), jadi modul ini tidak boleh
 * bergantung pada next/headers.
 *
 * Aturan sesi:
 *  - Pelanggan: tetap masuk 7 hari (cookie bertanggal kedaluwarsa), demi kenyamanan berbelanja.
 *  - Admin & Superadmin: cookie sesi (hilang saat browser ditutup), berakhir setelah
 *    STAF_IDLE_MENIT tanpa aktivitas, dan paling lama STAF_MAKS_JAM sejak login. Batas waktu
 *    diperiksa di server, jadi tetap berlaku walau browser memulihkan cookie sesi.
 */

export type Role = "user" | "admin" | "superadmin";

/**
 * [TAMBAHAN] Penanda perangkat staf: dipasang saat Admin/Superadmin login dan bertahan 1 tahun.
 * Di perangkat bertanda, Google Analytics tidak dimuat agar kunjungan pengelola saat menguji
 * website tidak ikut terhitung di data pengujian SEO.
 */
export const COOKIE_PERANGKAT_STAF = "jk_perangkat_staf";

export const COOKIE_SESI: Record<Role, string> = {
  user: "jk_user",
  admin: "jk_admin",
  superadmin: "jk_superadmin",
};


export type IsiToken = { r: Role; id: number; exp: number; iat?: number; seen?: number };

export const isStaf = (role: Role) => role !== "user";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib diisi (min. 32 karakter) pada lingkungan production.");
  }
  // Mode development: rahasia turunan agar website tetap dapat dicoba.
  return "dev-only-secret::" + (process.env.DATABASE_URL ?? "jati-kembang");
}

function sign(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

function tulis(isi: IsiToken): string {
  const payload = Buffer.from(JSON.stringify(isi)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Token baru saat login. */
export function buatToken(role: Role, id: number, now = Date.now()): string {
  if (!isStaf(role)) return tulis({ r: role, id, exp: now + SESI_PELANGGAN_HARI * 86400_000 });
  return tulis({ r: role, id, iat: now, seen: now, exp: now + STAF_MAKS_JAM * 3600_000 });
}

/** Token staf yang sama dengan waktu aktivitas terakhir diperbarui (batas 12 jam tidak ikut bergeser). */
export function segarkanToken(isi: IsiToken, now = Date.now()): string {
  return tulis({ ...isi, seen: now });
}

/** Membaca & memeriksa token; null bila palsu, salah peran, kedaluwarsa, atau staf terlalu lama tidak aktif. */
export function bacaToken(token: string | undefined, role: Role, now = Date.now()): IsiToken | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const isi = JSON.parse(Buffer.from(payload, "base64url").toString()) as IsiToken;
    if (isi.r !== role || !Number.isInteger(isi.id) || !(isi.exp > now)) return null;
    if (isStaf(role)) {
      // Token staf format lama (tanpa waktu aktivitas) tidak diterima lagi: wajib login ulang.
      if (typeof isi.seen !== "number" || typeof isi.iat !== "number") return null;
      if (now - isi.seen >= STAF_IDLE_MENIT * 60_000) return null;
    }
    return isi;
  } catch {
    return null;
  }
}

/** Opsi cookie: staf tanpa maxAge (cookie sesi, hilang saat browser ditutup). */
export function opsiCookie(role: Role) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(isStaf(role) ? {} : { maxAge: SESI_PELANGGAN_HARI * 86400 }),
  };
}
