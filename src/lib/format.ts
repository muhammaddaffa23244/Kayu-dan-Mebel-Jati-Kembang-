export function formatRupiah(angka: number): string {
  return "Rp" + new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(angka));
}

export function formatTanggal(value: Date | string | null | undefined, withTime = false): string {
  if (!value) return "-";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Asia/Jakarta",
  }).format(d);
}

/** yyyy-mm-dd untuk input type="date" (zona waktu WIB). */
export function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 150);
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
}

/** "Rina Kartika Sari" → "Rina S." agar nama lengkap pelanggan tidak ditampilkan di halaman publik. */
export function namaSingkat(nama: string): string {
  const bagian = nama.trim().split(/\s+/);
  return bagian.length > 1 ? `${bagian[0]} ${bagian[bagian.length - 1][0].toUpperCase()}.` : bagian[0];
}

/**
 * Tautan WhatsApp (wa.me) untuk menghubungi pelanggan dari panel.
 * Nomor Indonesia "08…" / "+62…" / "62…" diubah ke format internasional tanpa tanda.
 * Mengembalikan null bila nomornya tidak masuk akal.
 */
export function tautanWhatsApp(noHp: string | null | undefined, pesan?: string): string | null {
  let n = (noHp ?? "").replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("8")) n = "62" + n;
  if (!/^62\d{8,13}$/.test(n)) return null;
  return `https://wa.me/${n}${pesan ? `?text=${encodeURIComponent(pesan)}` : ""}`;
}

/** Rp1.500.000 → "1,5 jt"; Rp450.000 → "450 rb" (untuk daftar harga yang ringkas). */
export function ringkasRupiah(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} rb`;
  return String(n);
}

/** Rentang harga ringkas, mis. "Rp120 rb – 1,1 jt"; satu harga bila termurah = termahal. */
export function rentangHarga(min: number, max: number): string {
  return min === max ? `Rp${ringkasRupiah(min)}` : `Rp${ringkasRupiah(min)} – ${ringkasRupiah(max)}`;
}
