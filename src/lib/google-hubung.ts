import "server-only";
import crypto from "node:crypto";
import { execute, queryOne } from "./db";
import { siteUrl } from "./seo";

/*
 * [TAMBAHAN] "Hubungkan akun Google" untuk data Search Console & Analytics di panel.
 * Superadmin memberi izin baca sekali dengan akun Google pemilik properti; website menyimpan
 * refresh token (terenkripsi AES-256-GCM) dan memakainya untuk membaca data setiap hari.
 * Dipakai karena akun layanan baru saat ini tidak bisa ditambahkan ke Search Console/GA4 (bug Google).
 */

/** Izin wajib: membaca Search Console dan Analytics. */
export const SCOPE_WAJIB = [
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
];
/** Izin pilihan: mengirim email rekap harian dari Gmail pemilik ke alamatnya sendiri. Boleh tidak dicentang. */
export const SCOPE_EMAIL = "https://www.googleapis.com/auth/gmail.send";
/** Izin pilihan: menyimpan PDF rekap harian ke Google Drive. drive.file = hanya file buatan website ini, bukan isi Drive lain. */
export const SCOPE_DRIVE = "https://www.googleapis.com/auth/drive.file";
export const SCOPE_DATA = ["openid", "email", ...SCOPE_WAJIB, SCOPE_EMAIL, SCOPE_DRIVE];

export function redirectHubung(): string {
  return `${siteUrl()}/superadmin/hubungkan-google/kembali`;
}

export function buatUrlHubung(state: string): string {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectHubung(),
    response_type: "code",
    scope: SCOPE_DATA.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

function kunciEnkripsi(): Buffer {
  const s = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production" && (!s || s.length < 32)) throw new Error("SESSION_SECRET wajib diisi.");
  return crypto.createHash("sha256").update(`google-data::${s ?? process.env.DATABASE_URL ?? "jati-kembang"}`).digest();
}

function enkripsi(teks: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", kunciEnkripsi(), iv);
  const isi = Buffer.concat([c.update(teks, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), isi].map((b) => b.toString("base64url")).join(".");
}

function dekripsi(sandi: string): string | null {
  try {
    const [iv, tag, isi] = sandi.split(".").map((x) => Buffer.from(x, "base64url"));
    const d = crypto.createDecipheriv("aes-256-gcm", kunciEnkripsi(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(isi), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export type HasilTukar = { ok: true; email: string; bisaEmail: boolean; bisaDrive: boolean } | { ok: false; alasan: "izin_kurang" | "tanpa_refresh" | "gagal" };

/** Menukar kode dari Google dengan refresh token, memeriksa izin yang diberikan, lalu menyimpannya. */
export async function tukarDanSimpan(code: string): Promise<HasilTukar> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectHubung(),
      grant_type: "authorization_code",
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!res?.ok) return { ok: false, alasan: "gagal" };
  const j = (await res.json()) as { refresh_token?: string; scope?: string; access_token?: string };
  const diberi = new Set((j.scope ?? "").split(" "));
  if (!SCOPE_WAJIB.every((s) => diberi.has(s))) return { ok: false, alasan: "izin_kurang" };
  if (!j.refresh_token) return { ok: false, alasan: "tanpa_refresh" };

  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${j.access_token}` },
    cache: "no-store",
  }).catch(() => null);
  const email = info?.ok ? (((await info.json()) as { email?: string }).email ?? "") : "";

  await execute(
    `INSERT INTO akun_google_data (id, refresh_token, email, dihubungkan_pada) VALUES (1, ?, ?, now())
     ON CONFLICT (id) DO UPDATE SET refresh_token = EXCLUDED.refresh_token, email = EXCLUDED.email, dihubungkan_pada = now()`,
    [enkripsi(j.refresh_token), email.slice(0, 255)],
  );
  return { ok: true, email, bisaEmail: diberi.has(SCOPE_EMAIL), bisaDrive: diberi.has(SCOPE_DRIVE) };
}

export async function bacaAkunTerhubung(): Promise<{ refreshToken: string; email: string } | null> {
  let r: { refresh_token: string; email: string } | null;
  try {
    r = await queryOne<{ refresh_token: string; email: string }>("SELECT refresh_token, email FROM akun_google_data WHERE id = 1");
  } catch {
    return null; // tabel belum dibuat
  }
  if (!r) return null;
  const refreshToken = dekripsi(r.refresh_token);
  return refreshToken ? { refreshToken, email: r.email } : null;
}

export async function putuskanAkunGoogle(): Promise<void> {
  const a = await bacaAkunTerhubung();
  await execute("DELETE FROM akun_google_data WHERE id = 1");
  if (a) {
    // Cabut izin di Google juga; bila gagal (jaringan), baris sudah terhapus sehingga website tetap berhenti memakainya.
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: a.refreshToken }),
      cache: "no-store",
    }).catch(() => null);
  }
}
