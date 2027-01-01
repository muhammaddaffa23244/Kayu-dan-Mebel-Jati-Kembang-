import "server-only";
import { queryOne } from "./db";

/*
 * [TAMBAHAN] Mode maintenance (Subbab 3.7.4.7, pengaturan tambahan SuperAdmin).
 * Saat toko tutup, halaman website tetap bisa dibuka (katalog, produk, SEO tetap terbaca Google),
 * tetapi transaksi ditolak: tambah keranjang, checkout, buat pesanan, membuat tagihan pembayaran,
 * dan menyetujui penawaran pesanan khusus. Tombol cepatnya ada di Dashboard Superadmin (aturMaintenance).
 * Dibaca langsung dari database (tanpa cache) agar saklar Superadmin langsung berlaku.
 */

export const PESAN_TUTUP_BAWAAN = "Untuk sementara pembelian belum dapat dilakukan. Anda tetap bisa melihat produk dan menghubungi kami.";

export type StatusToko = { tutup: boolean; pesan: string };

export function statusDariPengaturan(p: { maintenance_aktif?: number | null; maintenance_pesan?: string | null }): StatusToko {
  const tutup = Number(p.maintenance_aktif) === 1;
  return { tutup, pesan: p.maintenance_pesan?.trim() || PESAN_TUTUP_BAWAAN };
}

export async function statusToko(): Promise<StatusToko> {
  const p = await queryOne<{ maintenance_aktif: number; maintenance_pesan: string | null }>(
    "SELECT maintenance_aktif, maintenance_pesan FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1",
  );
  return statusDariPengaturan(p ?? {});
}
