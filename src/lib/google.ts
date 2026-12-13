import "server-only";
import crypto from "node:crypto";
import { execute, queryOne } from "./db";
import { siteUrl } from "./seo";

/*
 * [TAMBAHAN] "Masuk dengan Google" untuk pelanggan (OAuth 2.0 / OpenID Connect,
 * alur authorization code). Aktif hanya bila GOOGLE_CLIENT_ID dan
 * GOOGLE_CLIENT_SECRET diisi di .env.
 */

export function googleAktif(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

function redirectUri(): string {
  return `${siteUrl()}/api/auth/google/callback`;
}

export function buatUrlLoginGoogle(state: string): string {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

type ProfilGoogle = { sub: string; email?: string; email_verified?: boolean; name?: string; picture?: string };

/** Hanya URL foto resmi Google (https, *.googleusercontent.com) yang disimpan. */
function fotoGoogleAman(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.endsWith(".googleusercontent.com") && url.length <= 500 ? url : null;
  } catch {
    return null;
  }
}

/** Menukar authorization code dengan token, lalu mengambil profil (sub, email, nama) dari Google. */
export async function ambilProfilGoogle(code: string): Promise<ProfilGoogle> {
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  if (!tokenRes.ok) throw new Error(`Token Google ditolak (${tokenRes.status})`);
  const { access_token } = (await tokenRes.json()) as { access_token?: string };
  if (!access_token) throw new Error("Token Google tidak diterima");

  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
    cache: "no-store",
  });
  if (!infoRes.ok) throw new Error(`Profil Google tidak dapat dibaca (${infoRes.status})`);
  return (await infoRes.json()) as ProfilGoogle;
}

/** Penanda password untuk akun yang dibuat lewat Google (tidak bisa dipakai login dengan password). */
export const PASSWORD_GOOGLE = "google$";

/**
 * Mencari / menautkan / membuat akun pelanggan dari profil Google.
 * Akun baru belum memiliki nomor HP, alamat, dan kode pos, sehingga
 * pelanggan diminta melengkapinya sebelum checkout.
 */
export async function akunDariGoogle(profil: ProfilGoogle): Promise<{ idUser: number; perluLengkapi: boolean }> {
  const email = profil.email?.toLowerCase();
  const fotoGoogle = fotoGoogleAman(profil.picture);
  if (!profil.sub || !email || profil.email_verified !== true) throw new Error("Email Google belum terverifikasi");

  let akun = await queryOne<{ id_user: number }>(`SELECT id_user FROM "user" WHERE google_id = ?`, [profil.sub]);
  if (!akun) {
    const lama = await queryOne<{ id_user: number; google_id: string | null }>(
      `SELECT id_user, google_id FROM "user" WHERE email = ?`,
      [email],
    );
    if (lama) {
      if (lama.google_id && lama.google_id !== profil.sub) throw new Error("Email tertaut dengan akun Google lain");
      // Email sama dan sudah diverifikasi Google: tautkan ke akun yang terdaftar.
      await execute(`UPDATE "user" SET google_id = ? WHERE id_user = ?`, [profil.sub, lama.id_user]);
      akun = { id_user: lama.id_user };
    } else {
      const res = await execute(
        `INSERT INTO "user" (nama, email, password, no_hp, alamat, kode_pos, google_id, foto_google) VALUES (?,?,?,?,?,?,?,?) RETURNING id_user`,
        [
          (profil.name || email.split("@")[0]).slice(0, 100),
          email,
          PASSWORD_GOOGLE + crypto.randomBytes(16).toString("hex"),
          "",
          "",
          "",
          profil.sub,
          fotoGoogle,
        ],
      );
      akun = { id_user: res.insertId };
    }
  }
  // Foto Google diperbarui setiap login agar mengikuti foto terbaru di akun Google.
  // Foto yang diunggah pelanggan sendiri (kolom foto) tidak disentuh dan tetap diutamakan.
  if (fotoGoogle) await execute(`UPDATE "user" SET foto_google = ? WHERE id_user = ?`, [fotoGoogle, akun.id_user]);
  return { idUser: akun.id_user, perluLengkapi: await profilBelumLengkap(akun.id_user) };
}

export async function profilBelumLengkap(idUser: number): Promise<boolean> {
  const u = await queryOne<{ no_hp: string; alamat: string; kode_pos: string }>(
    `SELECT no_hp, alamat, kode_pos FROM "user" WHERE id_user = ?`,
    [idUser],
  );
  return !u || !u.no_hp || !u.alamat || !u.kode_pos;
}
