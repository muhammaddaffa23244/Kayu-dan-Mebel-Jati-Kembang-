import Link from "next/link";
import type { Metadata } from "next";
import { logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import { requireSuperadmin } from "@/lib/auth";
import { kelengkapanWebsite } from "@/lib/statistik";

export const metadata: Metadata = { title: "Superadmin", robots: { index: false, follow: false } };

// Menu Superadmin (Owner) sesuai Wireframe S02–S06, Tabel 3.5, dan Use Case Gambar 3.5.
const MENU = [
  { href: "/superadmin", label: "Dashboard", exact: true },
  { href: "/superadmin/karyawan", label: "Admin / karyawan" },
  { href: "/superadmin/pelanggan", label: "User / pelanggan" },
  { href: "/superadmin/pengaturan", label: "Pengaturan website" },
  { href: "/superadmin/laporan", label: "Laporan" },
  { href: "/superadmin/monitoring-seo", label: "Monitoring SEO" },
  { href: "/superadmin/akun", label: "Akun saya" },
];

export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireSuperadmin();
  // Badge menu: jumlah pengaturan website yang belum lengkap (kontak, rekening, layanan, logo, Google).
  const belum = (await kelengkapanWebsite()).filter((k) => !k.siap).length;
  const menu = MENU.map((m) => (m.href === "/superadmin/pengaturan" ? { ...m, jumlah: belum, ketJumlah: "pengaturan belum lengkap" } : m));
  return (
    <PanelShell
      peran="Superadmin / Owner"
      nama={owner.nama}
      email={owner.email}
      menu={menu}
      akunHref="/superadmin/akun"
      logoutAction={logoutSuperadmin}
      extra={
        <>
          <p className="text-xs text-stone-500">Operasional (produk, kategori, pesanan, perusahaan, konten SEO):</p>
          <Link href="/admin" className="link">Buka panel operasional →</Link>
        </>
      }
    >
      {children}
    </PanelShell>
  );
}
