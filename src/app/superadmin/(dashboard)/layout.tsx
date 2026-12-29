import type { Metadata } from "next";
import { logoutSuperadmin } from "@/actions/auth";
import { PanelShell } from "@/components/layout/PanelShell";
import { requireSuperadmin } from "@/lib/auth";
import { menuDenganBadge } from "@/lib/menu-panel";

export const metadata: Metadata = { title: { template: "%s | Superadmin Jati Kembang", default: "Superadmin Jati Kembang" }, robots: { index: false, follow: false } };

// Menu Superadmin (Owner): Tabel 3.5 dan Use Case Gambar 3.5, ditambah semua pekerjaan Admin (src/lib/menu-panel.ts).
export default async function SuperadminLayout({ children }: { children: React.ReactNode }) {
  const owner = await requireSuperadmin();
  const menu = await menuDenganBadge("superadmin");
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
    >
      {children}
    </PanelShell>
  );
}
