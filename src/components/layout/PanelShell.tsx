import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { COOKIE_NOTIF } from "@/lib/notif";
import { type MenuPanel, PanelFrame } from "./PanelNav";

/** Kerangka halaman pengelolaan (Admin & Superadmin): sidebar, bilah atas, konten, dan notifikasi. */
export async function PanelShell({
  peran,
  peranSingkat,
  nama,
  email,
  menu,
  logoutAction,
  extra,
  akunHref = "/admin/akun",
  children,
}: {
  peran: string;
  /** Label pendek untuk posisi halaman di bilah atas, mis. "Admin" atau "Superadmin". */
  peranSingkat?: string;
  nama: string;
  email: string;
  menu: MenuPanel[];
  logoutAction: () => Promise<void>;
  extra?: ReactNode;
  akunHref?: string;
  children: ReactNode;
}) {
  // Notifikasi hasil tindakan (mis. "Produk berhasil ditambahkan") yang dititipkan server action.
  const notif = (await cookies()).get(COOKIE_NOTIF)?.value;
  return (
    <Notifikasi dariServer={notif} posisi="atas">
      <PanelFrame
        menu={menu}
        peran={peran}
        peranSingkat={peranSingkat ?? peran}
        nama={nama}
        email={email}
        akunHref={akunHref}
        logoutAction={logoutAction}
        extra={extra}
      >
        {children}
      </PanelFrame>
    </Notifikasi>
  );
}
