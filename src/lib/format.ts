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

/** "Selasa, 29 Desember 2026" (WIB), untuk judul tanggal di panel. */
export function hariTanggal(value: Date = new Date()): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(value);
}

/** Rentang tanggal ringkas (WIB): "1–29 Desember 2026", "28 November – 29 Desember 2026". */
export function rentangTanggal(dari: Date | string, sampai: Date | string): string {
  const bagian = (v: Date | string) => {
    const d = typeof v === "string" ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00+07:00` : v) : v;
    const p = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).formatToParts(d);
    const ambil = (t: string) => p.find((x) => x.type === t)?.value ?? "";
    return { hari: ambil("day"), bulan: ambil("month"), tahun: ambil("year") };
  };
  const a = bagian(dari);
  const b = bagian(sampai);
  if (a.tahun !== b.tahun) return `${a.hari} ${a.bulan} ${a.tahun} – ${b.hari} ${b.bulan} ${b.tahun}`;
  if (a.bulan !== b.bulan) return `${a.hari} ${a.bulan} – ${b.hari} ${b.bulan} ${b.tahun}`;
  if (a.hari !== b.hari) return `${a.hari}–${b.hari} ${b.bulan} ${b.tahun}`;
  return `${b.hari} ${b.bulan} ${b.tahun}`;
}

/** 4.5 → "4,5" (format angka Indonesia, satu angka di belakang koma). */
export function angkaDesimal(n: number): string {
  return n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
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

/** Komentar ulasan ditampilkan apa adanya: spasi dirapikan dan tanda kutip pembungkus (" “ ” ' ‘ ’) dibuang. */
export function teksUlasan(komentar: string | null | undefined): string {
  let t = (komentar ?? "").replace(/\s+/g, " ").trim();
  while (t.length >= 2 && /^["“”'‘’]/.test(t) && /["“”'‘’]$/.test(t)) t = t.slice(1, -1).trim();
  return t;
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
