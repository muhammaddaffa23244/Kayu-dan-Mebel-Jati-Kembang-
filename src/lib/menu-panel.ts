import "server-only";
import type { MenuPanel } from "@/components/layout/PanelNav";
import { queryOne } from "./db";
import { kelengkapanWebsite } from "./statistik";

/**
 * Menu Admin (Karyawan): Tabel 3.4 dan Use Case Gambar 3.4.
 * Produk, kategori, pesanan dan pengiriman, informasi perusahaan, konten SEO.
 */
export const MENU_ADMIN: MenuPanel[] = [
  { href: "/admin", label: "Dashboard", exact: true, ikon: "dasbor" },
  { href: "/admin/pesanan", label: "Pesanan", ikon: "struk", grup: "Penjualan" },
  { href: "/admin/pertanyaan", label: "Pesanan khusus", ikon: "chat", grup: "Penjualan" },
  { href: "/admin/ulasan", label: "Ulasan pelanggan", ikon: "bintang", grup: "Penjualan" },
  { href: "/admin/produk", label: "Produk", ikon: "paket", grup: "Katalog" },
  { href: "/admin/kategori", label: "Kategori", ikon: "tag", grup: "Katalog" },
  { href: "/admin/seo", label: "Konten SEO", ikon: "cari", grup: "Katalog" },
  { href: "/admin/perusahaan", label: "Perusahaan", ikon: "toko", grup: "Toko" },
];

/**
 * Menu Superadmin (Owner): Tabel 3.5 dan Use Case Gambar 3.5 (data Admin, data User, konten SEO,
 * pengaturan website, laporan), ditambah semua pekerjaan Admin karena pemilik berhak mengerjakan semuanya.
 * Halaman operasional tetap beralamat /admin/..., tetapi tampil dengan sidebar Superadmin yang sama.
 */
export const MENU_SUPERADMIN: MenuPanel[] = [
  { href: "/superadmin", label: "Dashboard", exact: true, ikon: "dasbor" },
  { href: "/superadmin/laporan", label: "Laporan", ikon: "grafik", grup: "Bisnis" },
  { href: "/superadmin/monitoring-seo", label: "Monitoring SEO", ikon: "cari", grup: "Bisnis" },
  { href: "/admin", label: "Dashboard operasional", exact: true, ikon: "jam", grup: "Penjualan" },
  { href: "/admin/pesanan", label: "Pesanan", ikon: "struk", grup: "Penjualan" },
  { href: "/admin/pertanyaan", label: "Pesanan khusus", ikon: "chat", grup: "Penjualan" },
  { href: "/admin/ulasan", label: "Ulasan pelanggan", ikon: "bintang", grup: "Penjualan" },
  { href: "/admin/produk", label: "Produk", ikon: "paket", grup: "Katalog" },
  { href: "/admin/kategori", label: "Kategori", ikon: "tag", grup: "Katalog" },
  { href: "/admin/seo", label: "Konten SEO", ikon: "ubah", grup: "Katalog" },
  { href: "/superadmin/karyawan", label: "Admin / karyawan", ikon: "perisai", grup: "Akun pengguna" },
  { href: "/superadmin/pelanggan", label: "User / pelanggan", ikon: "grup", grup: "Akun pengguna" },
  { href: "/admin/perusahaan", label: "Informasi perusahaan", ikon: "toko", grup: "Website" },
  { href: "/superadmin/pengaturan", label: "Pengaturan website", ikon: "gerigi", grup: "Website" },
];

/** Tambahkan angka "perlu ditindaklanjuti" pada menu: pesanan, pesanan khusus, dan (untuk owner) pengaturan yang belum lengkap. */
export async function menuDenganBadge(peran: "admin" | "superadmin"): Promise<MenuPanel[]> {
  const n = await queryOne<{ pesanan: number; pertanyaan: number }>(`SELECT
      (SELECT COUNT(*) FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
        WHERE pb.status_pembayaran = 'menunggu_verifikasi' OR p.status_pesanan IN ('dibayar','disiapkan','siap_diambil')) AS pesanan,
      (SELECT COUNT(*) FROM pertanyaan WHERE sudah_ditanggapi = 0) AS pertanyaan`);
  const belum = peran === "superadmin" ? (await kelengkapanWebsite()).filter((k) => !k.siap).length : 0;
  const menu = peran === "superadmin" ? MENU_SUPERADMIN : MENU_ADMIN;
  return menu.map((m) => {
    if (m.href === "/admin/pesanan") return { ...m, jumlah: Number(n?.pesanan ?? 0), ketJumlah: "pesanan perlu diproses" };
    if (m.href === "/admin/pertanyaan") return { ...m, jumlah: Number(n?.pertanyaan ?? 0), ketJumlah: "pesanan khusus perlu ditanggapi" };
    if (m.href === "/superadmin/pengaturan") return { ...m, jumlah: belum, ketJumlah: "pengaturan belum lengkap" };
    return m;
  });
}
