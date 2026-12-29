import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { SorotTombol } from "@/components/ui/SorotTombol";
import { COOKIE_NOTIF } from "@/lib/notif";
import { KELAS_GAYA_TOMBOL } from "@/lib/tampilan";
import { type MenuPanel, PanelFrame } from "./PanelNav";
import { PengingatSesi } from "./PengingatSesi";

/** Kerangka halaman pengelolaan (Admin & Superadmin): sidebar, bilah atas, konten, dan notifikasi. */
export async function PanelShell({
  peran,
  peranSesi,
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
  /** Peran akun yang sedang login, untuk pengingat sesi & tujuan login ulang. */
  peranSesi: "admin" | "superadmin";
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
      {/* Tombol bergaya silikon/kaca di seluruh panel (src/lib/tampilan.ts). */}
      <div className={`${KELAS_GAYA_TOMBOL} contents`}>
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
        <PengingatSesi peran={peranSesi} />
        <SorotTombol />
      </div>
    </Notifikasi>
  );
}
