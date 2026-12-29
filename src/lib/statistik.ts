import "server-only";
import { query, queryOne } from "./db";
import { formatTanggal } from "./format";
import { propertiGsc } from "./seo";
import type { StatusPesanan } from "./pesanan";

/*
 * Statistik untuk dashboard Admin & Superadmin. Semua angka dihitung langsung dari tabel
 * (pesanan, pembayaran, detail_pesanan, ulasan, pertanyaan) — tidak ada angka perkiraan.
 * Pendapatan = pembayaran berstatus lunas, dikelompokkan menurut tanggal bayar (WIB).
 */

export type TitikPendapatan = { kunci: string; total: number; jumlah: number };

const NAMA_BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Label pendek untuk kunci "YYYY-MM" (mis. "Des 2026") atau "YYYY-MM-DD" (mis. "13 Des"). */
export function labelKunci(kunci: string): string {
  const [t, b, h] = kunci.split("-");
  return h ? `${Number(h)} ${NAMA_BULAN[Number(b) - 1]}` : `${NAMA_BULAN[Number(b) - 1]} ${t}`;
}

/** Label sumbu yang pendek: bulan saja ("Jul") atau tanggal ("13 Des"); tahun ada di tooltip & tabel. */
export function labelSumbu(kunci: string): string {
  const [, b, h] = kunci.split("-");
  return h ? `${Number(h)} ${NAMA_BULAN[Number(b) - 1]}` : NAMA_BULAN[Number(b) - 1];
}

/** Pendapatan lunas per bulan untuk `bulan` bulan terakhir (termasuk bulan berjalan; bulan kosong = 0). */
export async function pendapatanBulanan(bulan = 6): Promise<TitikPendapatan[]> {
  const n = Math.min(24, Math.max(1, Math.floor(bulan))) - 1;
  return query<TitikPendapatan>(
    `SELECT to_char(b.bulan, 'YYYY-MM') AS kunci, COALESCE(SUM(p.total_harga), 0) AS total, COUNT(p.id_pesanan) AS jumlah
     FROM generate_series(date_trunc('month', now()) - interval '${n} month', date_trunc('month', now()), interval '1 month') AS b(bulan)
     LEFT JOIN pembayaran pb ON pb.status_pembayaran = 'lunas' AND date_trunc('month', pb.tanggal_bayar) = b.bulan
     LEFT JOIN pesanan p ON p.id_pesanan = pb.id_pesanan
     GROUP BY b.bulan ORDER BY b.bulan`,
  );
}

/** Pendapatan lunas per hari pada periode laporan (maks. 92 hari agar grafik tetap terbaca). */
export async function pendapatanHarian(dari: string, sampai: string): Promise<TitikPendapatan[] | null> {
  const hari = (Date.parse(sampai) - Date.parse(dari)) / 86_400_000;
  if (!(hari >= 0) || hari > 92) return null;
  return query<TitikPendapatan>(
    `SELECT to_char(d, 'YYYY-MM-DD') AS kunci, COALESCE(SUM(p.total_harga), 0) AS total, COUNT(p.id_pesanan) AS jumlah
     FROM generate_series(?::date, ?::date, interval '1 day') AS d
     LEFT JOIN pembayaran pb ON pb.status_pembayaran = 'lunas' AND pb.tanggal_bayar::date = d::date
     LEFT JOIN pesanan p ON p.id_pesanan = pb.id_pesanan
     GROUP BY d ORDER BY d`,
    [dari, sampai],
  );
}

/** Pendapatan lunas per bulan pada periode laporan (untuk periode lebih dari 3 bulan). */
export async function pendapatanPerBulan(dari: string, sampai: string): Promise<TitikPendapatan[]> {
  return query<TitikPendapatan>(
    `SELECT to_char(b.bulan, 'YYYY-MM') AS kunci, COALESCE(SUM(p.total_harga), 0) AS total, COUNT(p.id_pesanan) AS jumlah
     FROM generate_series(date_trunc('month', ?::date), date_trunc('month', ?::date), interval '1 month') AS b(bulan)
     LEFT JOIN pembayaran pb ON pb.status_pembayaran = 'lunas' AND date_trunc('month', pb.tanggal_bayar) = b.bulan
       AND pb.tanggal_bayar::date BETWEEN ?::date AND ?::date
     LEFT JOIN pesanan p ON p.id_pesanan = pb.id_pesanan
     GROUP BY b.bulan ORDER BY b.bulan`,
    [dari, sampai, dari, sampai],
  );
}

/** Jumlah pesanan per status (seluruh waktu) + pembayaran yang menunggu verifikasi admin. */
export async function hitungStatus() {
  const [baris, verifikasi] = await Promise.all([
    query<{ status_pesanan: StatusPesanan; n: number }>("SELECT status_pesanan, COUNT(*) AS n FROM pesanan GROUP BY status_pesanan"),
    queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM pembayaran WHERE status_pembayaran = 'menunggu_verifikasi'"),
  ]);
  const per = (s: StatusPesanan) => baris.find((b) => b.status_pesanan === s)?.n ?? 0;
  return { per, total: baris.reduce((a, b) => a + b.n, 0), verifikasi: verifikasi?.n ?? 0 };
}

/** Produk terlaris berdasarkan jumlah unit pada pesanan yang sudah lunas (opsional: periode tanggal bayar). */
export async function produkTerlaris(batas = 5, periode?: { dari: string; sampai: string }) {
  return query<{ id_produk: number; nama_produk: string; slug: string; unit: number; pendapatan: number }>(
    `SELECT pr.id_produk, pr.nama_produk, pr.slug, SUM(dp.jumlah) AS unit, SUM(dp.subtotal) AS pendapatan
     FROM detail_pesanan dp JOIN produk pr ON pr.id_produk = dp.id_produk
     JOIN pembayaran pb ON pb.id_pesanan = dp.id_pesanan AND pb.status_pembayaran = 'lunas'
     ${periode ? "WHERE pb.tanggal_bayar::date BETWEEN ? AND ?" : ""}
     GROUP BY pr.id_produk, pr.nama_produk, pr.slug ORDER BY unit DESC, pendapatan DESC LIMIT ${Math.max(1, Math.floor(batas))}`,
    periode ? [periode.dari, periode.sampai] : [],
  );
}

/** Rata-rata rating & jumlah ulasan seluruh produk. */
export async function ringkasUlasan() {
  return (await queryOne<{ total: number; rata: number | null }>("SELECT COUNT(*) AS total, AVG(rating)::float AS rata FROM ulasan")) ?? {
    total: 0,
    rata: null,
  };
}

export type Aktivitas = {
  jenis: "pesanan" | "lunas" | "ulasan" | "pertanyaan";
  waktu: Date;
  nama: string;
  ref: string;
  id: number;
  rating: number | null;
  /** "5 menit lalu", "kemarin", atau tanggal untuk yang lebih lama. */
  lalu: string;
};

/** Aktivitas pelanggan terbaru dari waktu yang benar-benar tercatat (pesanan, pembayaran lunas, ulasan, pertanyaan). */
function waktuRelatif(w: Date, sekarang: number): string {
  const menit = Math.floor((sekarang - new Date(w).getTime()) / 60_000);
  if (menit < 1) return "baru saja";
  if (menit < 60) return `${menit} menit lalu`;
  if (menit < 24 * 60) return `${Math.floor(menit / 60)} jam lalu`;
  if (menit < 48 * 60) return "kemarin";
  if (menit < 7 * 24 * 60) return `${Math.floor(menit / 1440)} hari lalu`;
  return formatTanggal(w);
}

export async function aktivitasTerbaru(batas = 10): Promise<Aktivitas[]> {
  const sekarang = Date.now();
  const baris = await query<Omit<Aktivitas, "lalu">>(
    `SELECT * FROM (
       SELECT 'pesanan' AS jenis, p.tanggal_pesanan AS waktu, u.nama, p.kode_pesanan AS ref, p.id_pesanan AS id, NULL::int AS rating
         FROM pesanan p JOIN "user" u ON u.id_user = p.id_user
       UNION ALL
       SELECT 'lunas', pb.tanggal_bayar, u.nama, p.kode_pesanan, p.id_pesanan, NULL
         FROM pembayaran pb JOIN pesanan p ON p.id_pesanan = pb.id_pesanan JOIN "user" u ON u.id_user = p.id_user
         WHERE pb.status_pembayaran = 'lunas' AND pb.tanggal_bayar IS NOT NULL
       UNION ALL
       SELECT 'ulasan', ul.tanggal_ulasan, u.nama, pr.nama_produk, ul.id_pesanan, ul.rating
         FROM ulasan ul JOIN "user" u ON u.id_user = ul.id_user JOIN produk pr ON pr.id_produk = ul.id_produk
       UNION ALL
       SELECT 'pertanyaan', q.dikirim_pada, q.nama, q.kebutuhan, q.id_pertanyaan, NULL FROM pertanyaan q
     ) a ORDER BY waktu DESC LIMIT ${Math.max(1, Math.floor(batas))}`,
  );
  return baris.map((a) => ({ ...a, lalu: waktuRelatif(a.waktu, sekarang) }));
}

export type ItemKelengkapan = { label: string; siap: boolean; keterangan: string };

/** Kelengkapan pengaturan website yang dibutuhkan pelanggan & evaluasi SEO (dihitung dari pengaturan_website). */
export async function kelengkapanWebsite(): Promise<ItemKelengkapan[]> {
  const [p, layanan] = await Promise.all([
    queryOne<{ logo: string | null; kontak: string | null; info_transfer_manual: string | null; google_site_verification: string | null; ga_measurement_id: string | null }>(
      "SELECT logo, kontak, info_transfer_manual, google_site_verification, ga_measurement_id FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1",
    ),
    queryOne<{ n: number; contoh: number }>(
      "SELECT COUNT(*) AS n, COUNT(*) FILTER (WHERE nama_layanan ILIKE '%(contoh)%' OR estimasi ILIKE '%(contoh)%') AS contoh FROM layanan_pengantaran WHERE aktif = 1",
    ),
  ]);
  return [
    { label: "Kontak telepon / email", siap: Boolean(p?.kontak), keterangan: "Tampil di footer dan halaman Tentang kami." },
    { label: "Rekening transfer manual", siap: Boolean(p?.info_transfer_manual), keterangan: "Tanpa rekening, opsi transfer manual tidak muncul saat pembayaran." },
    Number(layanan?.contoh ?? 0) > 0
      ? { label: "Layanan pengantaran aktif", siap: false, keterangan: "Masih memakai layanan contoh dari pemasangan awal. Ganti nama, biaya, dan estimasinya dengan data asli." }
      : { label: "Layanan pengantaran aktif", siap: Number(layanan?.n ?? 0) > 0, keterangan: "Tanpa layanan aktif, pelanggan hanya dapat memilih pickup." },
    { label: "Logo website", siap: Boolean(p?.logo), keterangan: "Dipakai di header dan data terstruktur (SEO)." },
    {
      label: "Verifikasi Google Search Console",
      siap: Boolean(p?.google_site_verification) || propertiGsc().startsWith("sc-domain:"),
      keterangan: "Dibutuhkan untuk data tayangan dan klik dari Google.",
    },
    { label: "Google Analytics 4", siap: Boolean(p?.ga_measurement_id), keterangan: "Mencatat kunjungan dan konversi pelanggan." },
  ];
}
