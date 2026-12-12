import Link from "next/link";
import type { Metadata } from "next";
import { logoutAdmin, logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import { requireStaff } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

// Menu Admin (Karyawan) sesuai Wireframe A02–A10 dan Tabel 3.4.
const MENU = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/produk", label: "Produk" },
  { href: "/admin/kategori", label: "Kategori" },
  { href: "/admin/pesanan", label: "Pesanan" },
  { href: "/admin/perusahaan", label: "Perusahaan" },
  { href: "/admin/seo", label: "Konten SEO" },
  { href: "/admin/pertanyaan", label: "Pertanyaan pesanan" },
  { href: "/admin/ulasan", label: "Ulasan pelanggan" },
  { href: "/admin/akun", label: "Akun saya" },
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
      ? { ...m, jumlah: n?.pesanan ?? 0, ketJumlah: "pesanan perlu diproses" }
      : m.href === "/admin/pertanyaan"
        ? { ...m, jumlah: n?.pertanyaan ?? 0, ketJumlah: "pertanyaan belum ditanggapi" }
        : m,
  );
  const owner = staff.role === "superadmin";
  return (
    <PanelShell
      peran={owner ? "Superadmin / Owner — operasional" : "Admin / Karyawan"}
      nama={staff.nama}
      email={staff.email}
      menu={menu}
      logoutAction={owner ? logoutSuperadmin : logoutAdmin}
      extra={owner ? <Link href="/superadmin" className="link">← Kembali ke manajemen Superadmin</Link> : undefined}
    >
      {children}
    </PanelShell>
  );
}
