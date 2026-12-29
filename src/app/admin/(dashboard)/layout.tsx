import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import type { Metadata } from "next";
import { logoutAdmin, logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import type { MenuPanel } from "@/components/layout/PanelNav";
import { requireStaff } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export const metadata: Metadata = { title: { template: "%s | Admin Jati Kembang", default: "Admin Jati Kembang" }, robots: { index: false, follow: false } };

// Menu Admin (Karyawan) sesuai Wireframe A02–A10 dan Tabel 3.4, dikelompokkan menurut tugas.
// "Akun saya" ada di kartu akun (bawah sidebar) dan avatar di bilah atas, bukan di daftar menu.
const MENU: MenuPanel[] = [
  { href: "/admin", label: "Dashboard", exact: true, ikon: "dasbor" },
  { href: "/admin/pesanan", label: "Pesanan", ikon: "struk", grup: "Penjualan" },
  { href: "/admin/pertanyaan", label: "Pesanan khusus", ikon: "chat", grup: "Penjualan" },
  { href: "/admin/ulasan", label: "Ulasan pelanggan", ikon: "bintang", grup: "Penjualan" },
  { href: "/admin/produk", label: "Produk", ikon: "paket", grup: "Katalog" },
  { href: "/admin/kategori", label: "Kategori", ikon: "tag", grup: "Katalog" },
  { href: "/admin/seo", label: "Konten SEO", ikon: "cari", grup: "Katalog" },
  { href: "/admin/perusahaan", label: "Perusahaan", ikon: "toko", grup: "Toko" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  // Badge menu: pesanan yang menunggu tindakan admin dan pertanyaan yang belum ditanggapi.
  const n = await queryOne<{ pesanan: number; pertanyaan: number }>(`SELECT
      (SELECT COUNT(*) FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
        WHERE pb.status_pembayaran = 'menunggu_verifikasi' OR p.status_pesanan IN ('dibayar','disiapkan','siap_diambil')) AS pesanan,
      (SELECT COUNT(*) FROM pertanyaan WHERE sudah_ditanggapi = 0) AS pertanyaan`);
  const menu = MENU.map((m) =>
    m.href === "/admin/pesanan"
      ? { ...m, jumlah: Number(n?.pesanan ?? 0), ketJumlah: "pesanan perlu diproses" }
      : m.href === "/admin/pertanyaan"
        ? { ...m, jumlah: Number(n?.pertanyaan ?? 0), ketJumlah: "pesanan khusus perlu ditanggapi" }
        : m,
  );
  const owner = staff.role === "superadmin";
  return (
    <PanelShell
      peranSesi={owner ? "superadmin" : "admin"}
      peran={owner ? "Superadmin (owner), panel operasional" : "Admin / Karyawan"}
      peranSingkat={owner ? "Operasional" : "Admin"}
      nama={staff.nama}
      email={staff.email}
      menu={menu}
      logoutAction={owner ? logoutSuperadmin : logoutAdmin}
      extra={
        owner ? (
          <Link href="/superadmin" className="flex items-center justify-between gap-2 font-semibold text-madu-300 hover:text-madu-100">
            <span className="inline-flex items-center gap-1"><Icon name="panah" className="h-4 w-4 rotate-180" aria-hidden /> Kembali ke Superadmin</span>
          </Link>
        ) : undefined
      }
    >
      {children}
    </PanelShell>
  );
}
