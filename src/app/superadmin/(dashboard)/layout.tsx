import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import type { Metadata } from "next";
import { logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import type { MenuPanel } from "@/components/layout/PanelNav";
import { requireSuperadmin } from "@/lib/auth";
import { kelengkapanWebsite } from "@/lib/statistik";

export const metadata: Metadata = { title: { template: "%s | Superadmin Jati Kembang", default: "Superadmin Jati Kembang" }, robots: { index: false, follow: false } };

// Menu Superadmin (Owner) sesuai Wireframe S02–S06, Tabel 3.5, dan Use Case Gambar 3.5, dikelompokkan menurut tugas.
const MENU: MenuPanel[] = [
  { href: "/superadmin", label: "Dashboard", exact: true, ikon: "dasbor" },
  { href: "/superadmin/laporan", label: "Laporan", ikon: "grafik", grup: "Bisnis" },
  { href: "/superadmin/monitoring-seo", label: "Monitoring SEO", ikon: "cari", grup: "Bisnis" },
  { href: "/superadmin/karyawan", label: "Admin / karyawan", ikon: "perisai", grup: "Akun pengguna" },
  { href: "/superadmin/pelanggan", label: "User / pelanggan", ikon: "grup", grup: "Akun pengguna" },
  { href: "/superadmin/pengaturan", label: "Pengaturan website", ikon: "gerigi", grup: "Website" },
];

export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireSuperadmin();
  // Badge menu: jumlah pengaturan website yang belum lengkap (kontak, rekening, layanan, logo, Google).
  const belum = (await kelengkapanWebsite()).filter((k) => !k.siap).length;
  const menu = MENU.map((m) => (m.href === "/superadmin/pengaturan" ? { ...m, jumlah: belum, ketJumlah: "pengaturan belum lengkap" } : m));
  return (
    <PanelShell
      peranSesi="superadmin"
      peran="Superadmin / Owner"
      peranSingkat="Superadmin"
      nama={owner.nama}
      email={owner.email}
      menu={menu}
      akunHref="/superadmin/akun"
      logoutAction={logoutSuperadmin}
      extra={
        <>
          <p className="text-kayu-300">Produk, kategori, pesanan, perusahaan, dan konten SEO dikelola di panel operasional.</p>
          <Link href="/admin" className="mt-2 inline-flex items-center gap-1 font-semibold text-madu-300 hover:text-madu-100">
            Buka panel operasional <Icon name="panah" className="h-4 w-4" aria-hidden />
          </Link>
        </>
      }
    >
      {children}
    </PanelShell>
  );
}
