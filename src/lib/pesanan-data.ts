import "server-only";
import { query, queryOne } from "./db";
import type { MetodePembayaran, MetodePengiriman, StatusPembayaran, StatusPesanan } from "./pesanan";

export type DetailPesanan = {
  id_pesanan: number;
  kode_pesanan: string;
  id_user: number;
  tanggal_pesanan: Date;
  total_harga: number;
  metode_pengiriman: MetodePengiriman;
  status_pesanan: StatusPesanan;
  // pelanggan
  nama_user: string;
  email_user: string;
  no_hp_user: string;
  // pembayaran
  metode_pembayaran: MetodePembayaran | null;
  jumlah_pembayaran: number;
  tanggal_bayar: Date | null;
  status_pembayaran: StatusPembayaran;
  referensi_trx: string | null;
  bukti_transfer: string | null;
  url_pembayaran: string | null;
  batas_bayar: Date | null;
  // pengiriman
  layanan_pengiriman: string | null;
  nama_penerima: string | null;
  no_hp_penerima: string | null;
  alamat_pengiriman: string | null;
  kode_pos: string | null;
  biaya_pengiriman: number;
  estimasi_pengiriman: string | null;
  status_pengiriman: string;
  no_resi: string | null;
  tanggal_kirim: Date | null;
  tanggal_diambil: Date | null;
  items: {
    id_produk: number;
    nama_produk: string;
    slug: string;
    ukuran: string;
    gambar: string | null;
    alt_gambar: string | null;
    jumlah: number;
    harga: number;
    subtotal: number;
  }[];
};

const SELECT = `
  SELECT p.id_pesanan, p.kode_pesanan, p.id_user, p.tanggal_pesanan, p.total_harga, p.metode_pengiriman, p.status_pesanan,
         u.nama AS nama_user, u.email AS email_user, u.no_hp AS no_hp_user,
         pb.metode_pembayaran, pb.jumlah_pembayaran, pb.tanggal_bayar, pb.status_pembayaran, pb.referensi_trx, pb.bukti_transfer,
         pb.url_pembayaran, pb.batas_bayar,
         pg.layanan_pengiriman, pg.nama_penerima, pg.no_hp_penerima, pg.alamat_pengiriman, pg.kode_pos, pg.biaya_pengiriman,
         pg.estimasi_pengiriman, pg.status_pengiriman, pg.no_resi, pg.tanggal_kirim, pg.tanggal_diambil
  FROM pesanan p
  JOIN "user" u ON u.id_user = p.id_user
  JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
  JOIN pengiriman pg ON pg.id_pesanan = p.id_pesanan`;

export type PembayaranBermasalah = {
  id: number;
  referensi_trx: string;
  jumlah: number;
  alasan: "ganda" | "pesanan_dibatalkan";
  diterima_pada: Date;
  ditangani_pada: Date | null;
};

/** Uang yang masuk lewat payment gateway tetapi tidak dipakai (dibayar dua kali / pesanan dibatalkan). */
export function getPembayaranBermasalah(idPesanan: number): Promise<PembayaranBermasalah[]> {
  return query<PembayaranBermasalah>(
    `SELECT id, referensi_trx, jumlah, alasan, diterima_pada, ditangani_pada
     FROM pembayaran_bermasalah WHERE id_pesanan = ? ORDER BY id`,
    [idPesanan],
  );
}

async function withItems(row: Omit<DetailPesanan, "items"> | null): Promise<DetailPesanan | null> {
  if (!row) return null;
  const items = await query<DetailPesanan["items"][number]>(
    `SELECT dp.id_produk, pr.nama_produk, pr.slug, pr.ukuran, pr.gambar, pr.alt_gambar, dp.jumlah, dp.harga, dp.subtotal
     FROM detail_pesanan dp JOIN produk pr ON pr.id_produk = dp.id_produk WHERE dp.id_pesanan = ? ORDER BY dp.id_detail_pesanan`,
    [row.id_pesanan],
  );
  return { ...row, items };
}

/** Detail pesanan milik pelanggan tertentu (pelanggan hanya dapat melihat pesanannya sendiri). */
export async function getPesananPelanggan(kode: string, idUser: number): Promise<DetailPesanan | null> {
  return withItems(await queryOne(`${SELECT} WHERE p.kode_pesanan = ? AND p.id_user = ?`, [kode, idUser]));
}

/** Detail pesanan untuk Admin / Superadmin. */
export async function getPesananById(id: number): Promise<DetailPesanan | null> {
  return withItems(await queryOne(`${SELECT} WHERE p.id_pesanan = ?`, [id]));
}

/** Detail pesanan berdasarkan kode untuk Admin / Superadmin (mis. membuka invoice pelanggan). */
export async function getPesananByKode(kode: string): Promise<DetailPesanan | null> {
  return withItems(await queryOne(`${SELECT} WHERE p.kode_pesanan = ?`, [kode]));
}

/** Ulasan yang diberikan pelanggan untuk pesanan tertentu (ditampilkan di panel admin). */
export async function getUlasanPesanan(idPesanan: number) {
  return query<{ id_produk: number; nama_produk: string; slug: string; rating: number; komentar: string; tanggal_ulasan: Date }>(
    `SELECT u.id_produk, pr.nama_produk, pr.slug, u.rating, u.komentar, u.tanggal_ulasan
     FROM ulasan u JOIN produk pr ON pr.id_produk = u.id_produk WHERE u.id_pesanan = ? ORDER BY u.tanggal_ulasan`,
    [idPesanan],
  );
}
