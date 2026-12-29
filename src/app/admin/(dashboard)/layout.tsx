import type { Metadata } from "next";
import { logoutAdmin, logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import { requireStaff } from "@/lib/auth";
import { menuDenganBadge } from "@/lib/menu-panel";

// Judul tab mengikuti peran yang login: "Pesanan | Admin Jati Kembang" atau "Pesanan | Superadmin Jati Kembang".
export async function generateMetadata(): Promise<Metadata> {
  const staf = await requireStaff();
  const nama = staf.role === "superadmin" ? "Superadmin" : "Admin";
  return { title: { template: `%s | ${nama} Jati Kembang`, default: `${nama} Jati Kembang` }, robots: { index: false, follow: false } };
}

/**
 * Halaman operasional (/admin/...). Admin (Karyawan) melihat menu Tabel 3.4.
 * Superadmin (Owner) juga boleh membuka halaman ini; ia melihat sidebar Superadmin yang sama
 * dengan di /superadmin, jadi semua pekerjaan owner ada di satu panel (src/lib/menu-panel.ts).
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff();
  const owner = staff.role === "superadmin";
  const menu = await menuDenganBadge(owner ? "superadmin" : "admin");
  return (
    <PanelShell
      peranSesi={owner ? "superadmin" : "admin"}
      peran={owner ? "Superadmin / Owner" : "Admin / Karyawan"}
      peranSingkat={owner ? "Superadmin" : "Admin"}
      nama={staff.nama}
      email={staff.email}
      menu={menu}
      akunHref={owner ? "/superadmin/akun" : "/admin/akun"}
      logoutAction={owner ? logoutSuperadmin : logoutAdmin}
    >
      {children}
    </PanelShell>
  );
}
