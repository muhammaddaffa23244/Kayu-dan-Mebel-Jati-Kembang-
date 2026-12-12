import Link from "next/link";
import type { Metadata } from "next";
import { logoutAdmin, logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import { requireStaff } from "@/lib/auth";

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
  { href: "/admin/akun", label: "Akun saya" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const owner = staff.role === "superadmin";
  return (
    <PanelShell
      peran={owner ? "Superadmin / Owner — operasional" : "Admin / Karyawan"}
      nama={staff.nama}
      email={staff.email}
      menu={MENU}
      logoutAction={owner ? logoutSuperadmin : logoutAdmin}
      extra={owner ? <Link href="/superadmin" className="link">← Kembali ke manajemen Superadmin</Link> : undefined}
    >
      {children}
    </PanelShell>
  );
}
