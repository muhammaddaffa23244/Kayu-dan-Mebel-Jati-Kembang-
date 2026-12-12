/*
 * Notifikasi (toast) untuk aktivitas pelanggan.
 * Tiga nada sesuai kesepakatan tampilan:
 *   sukses     → hijau  : tindakan berhasil (login, tambah keranjang, bayar, ulasan, …)
 *   peringatan → kuning : perlu perhatian / bisa diperbaiki (gagal login, data belum lengkap, belum dibayar)
 *   bahaya     → merah  : tindakan menghapus / membatalkan, atau kegagalan serius (pembayaran gagal)
 * Berkas ini dipakai server dan browser, jadi tidak boleh mengimpor modul khusus server.
 */

export type Nada = "sukses" | "peringatan" | "bahaya";

export type AksiNotif =
  | { label: string; href: string }
  /** Tombol "Urungkan" setelah produk dihapus dari keranjang. */
  | { label: string; urungkan: { id_produk: number; jumlah: number } };

export type Notif = {
  id: string;
  nada: Nada;
  judul: string;
  pesan?: string;
  /** Ikon khusus untuk nada bahaya. */
  ikon?: "hapus" | "batal";
  aksi?: AksiNotif;
  /** Notifikasi dengan grup sama menggantikan yang lama (mis. ubah jumlah berkali-kali). */
  grup?: string;
};

export const COOKIE_NOTIF = "jk_notif";

export function idNotif(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Membaca isi cookie notifikasi dengan aman (nilai rusak diabaikan). */
export function bacaNotif(nilai: string | undefined | null): Notif | null {
  if (!nilai) return null;
  let teks = nilai;
  for (let i = 0; i < 3; i++) {
    try {
      const n = JSON.parse(teks) as Partial<Notif>;
      if (n && typeof n.id === "string" && typeof n.judul === "string" && (n.nada === "sukses" || n.nada === "peringatan" || n.nada === "bahaya")) {
        return n as Notif;
      }
      return null;
    } catch {
      try {
        teks = decodeURIComponent(teks);
      } catch {
        return null;
      }
    }
  }
  return null;
}
