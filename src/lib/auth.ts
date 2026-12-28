import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { queryOne } from "./db";
import { COOKIE_PERANGKAT_STAF, COOKIE_SESI, bacaToken, buatToken, opsiCookie, type Role } from "./sesi-token";

/*
 * Autentikasi tiga aktor (Tabel 2.1): User (Pelanggan), Admin (Karyawan),
 * Superadmin (Owner). Setiap aktor memiliki cookie sesi sendiri yang
 * ditandatangani HMAC-SHA256 (lib/sesi-token.ts), dan password disimpan sebagai hash scrypt.
 * Sesi staf berakhir saat browser ditutup, setelah 2 jam tidak aktif, atau 12 jam sejak login.
 */

export type { Role };

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const computed = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === computed.length && crypto.timingSafeEqual(expected, computed);
}

export async function createSession(role: Role, id: number) {
  const store = await cookies();
  store.set(COOKIE_SESI[role], buatToken(role, id), opsiCookie(role));
  if (role !== "user") {
    store.set(COOKIE_PERANGKAT_STAF, "1", { ...opsiCookie("user"), maxAge: 365 * 86400 });
  }
}

export async function destroySession(role: Role) {
  const store = await cookies();
  store.delete(COOKIE_SESI[role]);
}

async function sessionId(role: Role): Promise<number | null> {
  const store = await cookies();
  return bacaToken(store.get(COOKIE_SESI[role])?.value, role)?.id ?? null;
}

export type SessionUser = { id: number; nama: string; email: string };
export type StaffSession = SessionUser & { role: "admin" | "superadmin" };

const TABLE: Record<Role, { table: string; idCol: string }> = {
  user: { table: `"user"`, idCol: "id_user" },
  admin: { table: "admin", idCol: "id_admin" },
  superadmin: { table: "superadmin", idCol: "id_superadmin" },
};

/** Mengambil akun yang sedang login untuk peran tertentu (null bila belum login / akun sudah dihapus). */
export async function getSession(role: Role): Promise<SessionUser | null> {
  const id = await sessionId(role);
  if (!id) return null;
  const { table, idCol } = TABLE[role];
  return queryOne<SessionUser>(`SELECT ${idCol} AS id, nama, email FROM ${table} WHERE ${idCol} = ?`, [id]);
}

/** Pelanggan wajib login; bila belum, diarahkan ke halaman masuk lalu kembali ke `next`. */
export async function requireUser(next = "/"): Promise<SessionUser> {
  const user = await getSession("user");
  if (!user) redirect(`/masuk?next=${encodeURIComponent(next)}`);
  return user;
}

/**
 * Halaman operasional (produk, kategori, pesanan, perusahaan, konten SEO)
 * dapat diakses Admin dan juga Superadmin (Use Case Gambar 3.5).
 */
export async function getStaff(): Promise<StaffSession | null> {
  const owner = await getSession("superadmin");
  if (owner) return { ...owner, role: "superadmin" };
  const admin = await getSession("admin");
  if (admin) return { ...admin, role: "admin" };
  return null;
}

/**
 * Ada cookie sesi staf yang ditolak (tidak aktif 2 jam / lewat 12 jam): dipakai agar halaman login
 * menjelaskan bahwa sesi berakhir otomatis, bukan sekadar meminta login.
 */
async function sesiStafBerakhir(): Promise<boolean> {
  if ((await headers()).get("x-sesi-staf-berakhir") === "1") return true; // ditandai src/proxy.ts
  const store = await cookies();
  return (["admin", "superadmin"] as const).some((r) => {
    const nilai = store.get(COOKIE_SESI[r])?.value;
    return Boolean(nilai) && !bacaToken(nilai, r);
  });
}

export async function requireStaff(): Promise<StaffSession> {
  const staff = await getStaff();
  if (!staff) redirect(`/staf/login?peran=admin${(await sesiStafBerakhir()) ? "&sesi=habis" : ""}`);
  return staff;
}

export async function requireSuperadmin(): Promise<SessionUser> {
  const owner = await getSession("superadmin");
  // Admin yang membuka menu khusus owner dikembalikan ke panelnya sendiri.
  if (!owner) {
    redirect((await getSession("admin")) ? "/admin?akses=owner" : `/staf/login?peran=superadmin${(await sesiStafBerakhir()) ? "&sesi=habis" : ""}`);
  }
  return owner;
}
