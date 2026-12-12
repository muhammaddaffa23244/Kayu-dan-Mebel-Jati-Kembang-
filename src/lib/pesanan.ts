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

export function nadaStatus(status: string): "netral" | "peringatan" | "sukses" | "bahaya" | "info" {
  switch (status) {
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
