/** Hasil server action yang ditampilkan oleh <ActionForm>. */
/** `field` = nama kolom yang salah, agar form menyorot dan memfokuskan kolom tersebut. */
/** `judul`/`nada` = judul & warna notifikasi di halaman pelanggan (bawaan: sukses → hijau, galat → kuning). */
export type FormState = { error?: string; ok?: string; field?: string; judul?: string; nada?: "sukses" | "peringatan" | "bahaya" } | null;

export function str(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function int(fd: FormData, key: string): number {
  const n = Number(str(fd, key));
  return Number.isFinite(n) ? Math.trunc(n) : NaN;
}

export function isEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function isPhone(v: string): boolean {
  return /^[0-9+\-\s]{8,20}$/.test(v);
}

export function isKodePos(v: string): boolean {
  return /^[0-9]{5}$/.test(v);
}

export function isSlug(v: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
}

/** Mengembalikan nama field wajib pertama yang kosong, atau null. */
export function missing(fd: FormData, fields: Record<string, string>): string | null {
  for (const [key, label] of Object.entries(fields)) {
    if (!str(fd, key)) return label;
  }
  return null;
}

/** Galat untuk kolom wajib pertama yang kosong (beserta nama kolomnya), atau null. */
export function wajib(fd: FormData, fields: Record<string, string>): FormState {
  for (const [key, label] of Object.entries(fields)) {
    if (!str(fd, key)) return { error: `${label} wajib diisi.`, field: key };
  }
  return null;
}

/** Hanya mengizinkan path internal (mencegah open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
