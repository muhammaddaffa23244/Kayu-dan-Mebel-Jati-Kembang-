/*
 * Status pesanan, pengiriman, dan pembayaran.
 * Alur mengikuti Activity Diagram 4 dan Wireframe P11 / A07:
 *   Pengantaran : Menunggu bayar → Dibayar → Disiapkan → Dikirim → (Diterima) → Selesai
 *   Pickup      : Menunggu bayar → Dibayar → Disiapkan → Siap diambil → (Diambil) → Selesai
 */

export type StatusPesanan =
  | "menunggu_pembayaran"
  | "dibayar"
  | "disiapkan"
  | "dikirim"
  | "siap_diambil"
  | "selesai"
  | "dibatalkan";

export type StatusPembayaran = "menunggu" | "menunggu_verifikasi" | "lunas" | "gagal";
export type MetodePembayaran = "qris" | "virtual_account" | "e_wallet" | "transfer_manual";
export type MetodePengiriman = "pengantaran" | "pickup";

export const LABEL_STATUS_PESANAN: Record<StatusPesanan, string> = {
  menunggu_pembayaran: "Menunggu pembayaran",
  dibayar: "Dibayar",
  disiapkan: "Disiapkan",
  dikirim: "Dikirim",
  siap_diambil: "Siap diambil",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

export const LABEL_STATUS_PEMBAYARAN: Record<StatusPembayaran, string> = {
  menunggu: "Menunggu pembayaran",
  menunggu_verifikasi: "Menunggu verifikasi admin",
  lunas: "Lunas",
  gagal: "Gagal",
};

export const LABEL_STATUS_PENGIRIMAN: Record<string, string> = {
  menunggu: "Menunggu",
  disiapkan: "Disiapkan",
  dikirim: "Dikirim",
  diterima: "Diterima",
  siap_diambil: "Siap diambil",
  diambil: "Diambil",
};

export const LABEL_METODE_PEMBAYARAN: Record<MetodePembayaran, string> = {
  qris: "QRIS",
  virtual_account: "Virtual Account",
  e_wallet: "E-Wallet",
  transfer_manual: "Transfer manual",
};

export const LABEL_PENGIRIMAN: Record<MetodePengiriman, string> = {
  pengantaran: "Pengantaran",
  pickup: "Pickup di lokasi",
};

/** Tahapan yang ditampilkan sebagai timeline di halaman Pesanan saya (Wireframe P11). */
export function timeline(metode: MetodePengiriman): { key: string; label: string }[] {
  // Diterima/Diambil dan Selesai terjadi bersamaan (pesanan menjadi "selesai" saat barang diterima/diambil),
  // tetapi ditampilkan terpisah mengikuti timeline Wireframe P11.
  return metode === "pengantaran"
    ? [
        { key: "dibayar", label: "Dibayar" },
        { key: "disiapkan", label: "Disiapkan" },
        { key: "dikirim", label: "Dikirim" },
        { key: "diterima", label: "Diterima" },
        { key: "selesai", label: "Selesai" },
      ]
    : [
        { key: "dibayar", label: "Dibayar" },
        { key: "disiapkan", label: "Disiapkan" },
        { key: "siap_diambil", label: "Siap diambil" },
        { key: "diambil", label: "Diambil" },
        { key: "selesai", label: "Selesai" },
      ];
}

export function tahapIndex(metode: MetodePengiriman, status: StatusPesanan): number {
  return timeline(metode).findIndex((t) => t.key === status);
}

export function nadaStatus(status: string): "netral" | "peringatan" | "sukses" | "bahaya" | "info" | "proses" {
  switch (status) {
    case "dibayar":
    case "disiapkan":
      return "proses";
    case "menunggu_pembayaran":
    case "menunggu":
    case "menunggu_verifikasi":
      return "peringatan";
    case "selesai":
    case "lunas":
    case "diterima":
    case "diambil":
      return "sukses";
    case "dibatalkan":
    case "gagal":
      return "bahaya";
    case "siap_diambil":
    case "dikirim":
      return "info";
    default:
      return "netral";
  }
}

export function kodePesanan(id: number): string {
  return `JK-${String(id).padStart(3, "0")}`;
}

export function kodeInvoice(kode: string): string {
  return `INV-${kode}`;
}

/** Data minimum untuk menjelaskan posisi pesanan (dipakai halaman pelanggan dan panel admin). */
type PosisiPesanan = {
  metode_pengiriman: MetodePengiriman;
  status_pesanan: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  metode_pembayaran?: MetodePembayaran | null;
};

/** Kalimat yang dibaca pelanggan di halaman Pesanan saya: tahap saat ini & apa yang perlu ia lakukan. */
export function keteranganStatusPelanggan(d: PosisiPesanan): string {
  const antar = d.metode_pengiriman === "pengantaran";
  switch (d.status_pesanan) {
    case "menunggu_pembayaran":
      return d.status_pembayaran === "menunggu_verifikasi"
        ? "Bukti transfer sedang diperiksa admin. Pesanan diproses setelah pembayaran dinyatakan lunas."
        : "Selesaikan pembayaran agar pesanan dapat diproses.";
    case "dibayar":
      return "Pembayaran sudah diterima. Pesanan menunggu disiapkan oleh Jati Kembang.";
    case "disiapkan":
      return antar
        ? "Pesanan sedang disiapkan. Status berubah menjadi Dikirim saat barang berangkat ke alamat Anda."
        : "Pesanan sedang disiapkan. Status berubah menjadi Siap diambil saat barang bisa diambil.";
    case "dikirim":
      return "Pesanan sedang diantar. Setelah barang sampai dan sudah Anda periksa, tekan tombol Pesanan sudah diterima.";
    case "siap_diambil":
      return "Pesanan siap diambil di lokasi Jati Kembang. Status menjadi Selesai setelah barang diambil.";
    case "selesai":
      return "Pesanan selesai. Beri ulasan untuk setiap produk yang Anda beli.";
    case "dibatalkan":
      return "Pesanan ini dibatalkan.";
  }
}

/**
 * Untuk panel admin: siapa yang perlu bertindak berikutnya (admin atau pelanggan) dan apa tindakannya.
 * Menghubungkan alur kedua aktor sehingga admin tahu pesanan sedang menunggu siapa.
 */
export function langkahBerikutnya(d: PosisiPesanan): { giliran: "admin" | "pelanggan" | "tidak_ada"; teks: string } {
  const antar = d.metode_pengiriman === "pengantaran";
  switch (d.status_pesanan) {
    case "menunggu_pembayaran":
      if (d.status_pembayaran === "menunggu_verifikasi") {
        return { giliran: "admin", teks: "Periksa bukti transfer, cocokkan dengan mutasi rekening, lalu terima atau tolak." };
      }
      if (d.status_pembayaran === "gagal") {
        return { giliran: "pelanggan", teks: "Pembayaran sebelumnya gagal atau bukti ditolak. Menunggu pelanggan membayar ulang." };
      }
      return d.metode_pembayaran
        ? { giliran: "pelanggan", teks: `Menunggu pelanggan menyelesaikan pembayaran (${LABEL_METODE_PEMBAYARAN[d.metode_pembayaran]}).` }
        : { giliran: "pelanggan", teks: "Pelanggan belum memilih metode pembayaran." };
    case "dibayar":
      return { giliran: "admin", teks: "Pembayaran lunas. Siapkan pesanan, lalu ubah status menjadi Disiapkan." };
    case "disiapkan":
      return antar
        ? { giliran: "admin", teks: "Setelah barang berangkat, catat tanggal kirim (dan no. resi bila ada)." }
        : { giliran: "admin", teks: "Saat barang siap diambil, ubah status menjadi Siap diambil." };
    case "dikirim":
      return { giliran: "pelanggan", teks: "Barang dalam pengantaran. Menunggu pelanggan menekan Pesanan sudah diterima (admin juga dapat menandainya)." };
    case "siap_diambil":
      return { giliran: "pelanggan", teks: "Menunggu pelanggan datang mengambil barang. Konfirmasi di sini saat barang diambil." };
    case "selesai":
      return { giliran: "tidak_ada", teks: "Pesanan selesai. Pelanggan dapat memberi ulasan untuk setiap produk." };
    case "dibatalkan":
      return { giliran: "tidak_ada", teks: "Pesanan dibatalkan; tidak ada tindakan lanjutan." };
  }
}
