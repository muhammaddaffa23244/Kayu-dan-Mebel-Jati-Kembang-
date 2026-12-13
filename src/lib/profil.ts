/** [TAMBAHAN] Foto profil pelanggan yang tampil: foto unggahan → foto akun Google → null (inisial nama). */
export type SumberFoto = "unggahan" | "google" | "kosong";

export function fotoProfil(u: { foto?: string | null; foto_google?: string | null } | null | undefined): { src: string | null; sumber: SumberFoto } {
  if (u?.foto) return { src: `/foto-profil/${encodeURIComponent(u.foto)}`, sumber: "unggahan" };
  if (u?.foto_google) return { src: u.foto_google, sumber: "google" };
  return { src: null, sumber: "kosong" };
}

export function inisialNama(nama: string | null | undefined): string {
  return (
    (nama ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((k) => k[0]?.toUpperCase())
      .join("") || "?"
  );
}
