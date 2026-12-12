import "server-only";
import { query } from "./db";
import type { MetodePengiriman, StatusPesanan } from "./pesanan";

/*
 * Laporan penjualan & pengiriman (Wireframe S06, Sequence Diagram 3.21).
 * Penjualan terkonfirmasi = pembayaran berstatus lunas pada periode tanggal bayar.
 * Total terkonfirmasi termasuk biaya pengantaran; penjualan produk tidak termasuk.
 */

export type BarisLaporan = {
  id_pesanan: number;
  kode_pesanan: string;
  nama: string;
  tanggal_bayar: Date;
  total_harga: number;
  biaya_pengiriman: number;
  status_pesanan: StatusPesanan;
  metode_pengiriman: MetodePengiriman;
  layanan_pengiriman: string | null;
  alamat_pengiriman: string | null;
  status_pengiriman: string;
  tanggal_kirim: Date | null;
  tanggal_diambil: Date | null;
  no_resi: string | null;
};

export function periodeValid(dari?: string, sampai?: string): { dari: string; sampai: string } | null {
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!dari || !sampai || !re.test(dari) || !re.test(sampai) || dari > sampai) return null;
  return { dari, sampai };
}

export async function getLaporan(dari: string, sampai: string) {
  const terkonfirmasi = await query<BarisLaporan>(
    `SELECT p.id_pesanan, p.kode_pesanan, u.nama, pb.tanggal_bayar, p.total_harga, pg.biaya_pengiriman, p.status_pesanan,
            p.metode_pengiriman, pg.layanan_pengiriman, pg.alamat_pengiriman, pg.status_pengiriman, pg.tanggal_kirim,
            pg.tanggal_diambil, pg.no_resi
     FROM pesanan p JOIN "user" u ON u.id_user = p.id_user
     JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan JOIN pengiriman pg ON pg.id_pesanan = p.id_pesanan
     WHERE pb.status_pembayaran = 'lunas' AND pb.tanggal_bayar::date BETWEEN ? AND ?
     ORDER BY pb.tanggal_bayar`,
    [dari, sampai],
  );
  const belumBayar = await query<{ kode_pesanan: string; nama: string; tanggal_pesanan: Date; total_harga: number; metode_pengiriman: MetodePengiriman }>(
    `SELECT p.kode_pesanan, u.nama, p.tanggal_pesanan, p.total_harga, p.metode_pengiriman
     FROM pesanan p JOIN "user" u ON u.id_user = p.id_user JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     WHERE pb.status_pembayaran <> 'lunas' AND p.status_pesanan <> 'dibatalkan' AND p.tanggal_pesanan::date BETWEEN ? AND ?
     ORDER BY p.tanggal_pesanan`,
    [dari, sampai],
  );
  const totalDibayar = terkonfirmasi.reduce((s, r) => s + r.total_harga, 0);
  const totalOngkir = terkonfirmasi.reduce((s, r) => s + r.biaya_pengiriman, 0);
  return {
    terkonfirmasi,
    belumBayar,
    ringkasan: {
      totalDibayar,
      totalOngkir,
      penjualanProduk: totalDibayar - totalOngkir,
      jumlahPesanan: terkonfirmasi.length,
      pengantaran: terkonfirmasi.filter((r) => r.metode_pengiriman === "pengantaran").length,
      pickup: terkonfirmasi.filter((r) => r.metode_pengiriman === "pickup").length,
    },
  };
}
