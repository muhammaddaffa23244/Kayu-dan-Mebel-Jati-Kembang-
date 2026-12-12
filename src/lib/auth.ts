import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { queryOne } from "./db";

/*
 * Autentikasi tiga aktor (Tabel 2.1): User (Pelanggan), Admin (Karyawan),
 * Superadmin (Owner). Setiap aktor memiliki cookie sesi sendiri yang
 * ditandatangani HMAC-SHA256, dan password disimpan sebagai hash scrypt.
 */

export type Role = "user" | "admin" | "superadmin";

const COOKIE: Record<Role, string> = {
  user: "jk_user",
  admin: "jk_admin",
  superadmin: "jk_superadmin",
};
const SESSION_DAYS = 7;

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: string, len: number) => Promise<Buffer>;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET wajib diisi (min. 32 karakter) pada lingkungan production.");
  }
  // Mode development: rahasia turunan agar website tetap dapat dicoba.
  return "dev-only-secret::" + (process.env.DATABASE_URL ?? "jati-kembang");
}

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

function sign(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

function encodeToken(role: Role, id: number): string {
  const payload = Buffer.from(JSON.stringify({ r: role, id, exp: Date.now() + SESSION_DAYS * 86400_000 })).toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

function decodeToken(token: string | undefined, role: Role): number | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (expected.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { r: Role; id: number; exp: number };
    if (data.r !== role || data.exp < Date.now() || !Number.isInteger(data.id)) return null;
    return data.id;
  } catch {
    return null;
  }
}

export async function createSession(role: Role, id: number) {
  const store = await cookies();
  store.set(COOKIE[role], encodeToken(role, id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession(role: Role) {
  const store = await cookies();
  store.delete(COOKIE[role]);
}

async function sessionId(role: Role): Promise<number | null> {
  const store = await cookies();
  return decodeToken(store.get(COOKIE[role])?.value, role);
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

export async function requireStaff(): Promise<StaffSession> {
  const staff = await getStaff();
  if (!staff) redirect("/staf/login?peran=admin");
  return staff;
}

export async function requireSuperadmin(): Promise<SessionUser> {
  const owner = await getSession("superadmin");
  // Admin yang membuka menu khusus owner dikembalikan ke panelnya sendiri.
  if (!owner) redirect((await getSession("admin")) ? "/admin?akses=owner" : "/staf/login?peran=superadmin");
  return owner;
}
