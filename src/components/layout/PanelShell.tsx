import Link from "next/link";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { COOKIE_NOTIF } from "@/lib/notif";
import { type MenuPanel, PanelNav } from "./PanelNav";

/** Kerangka halaman pengelolaan (Admin & Superadmin): header, menu samping, konten, dan notifikasi. */
export async function PanelShell({
  peran,
  nama,
  email,
  menu,
  logoutAction,
  extra,
  akunHref = "/admin/akun",
  children,
}: {
  peran: string;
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
      <div className="min-h-dvh bg-kayu-50/70">
        <header className="no-print sticky top-0 z-30 border-b border-kayu-100 bg-white/95">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
            <div className="flex items-center gap-4">
              <Link href="/" className="font-display text-xl font-semibold text-kayu-900">Jati Kembang</Link>
              <span className="rounded-full bg-kayu-100 px-2.5 py-0.5 text-xs font-semibold text-kayu-700">{peran}</span>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Link href={akunHref} title="Akun saya" className="rounded-full px-2 py-1 text-stone-600 transition hover:bg-kayu-50 hover:text-kayu-900">
                {nama} <span className="hidden text-stone-400 sm:inline">({email})</span>
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="btn-outline btn-sm">Keluar</button>
              </form>
            </div>
          </div>
        </header>
        <div className="md:flex">
          <aside className="no-print border-b border-kayu-100 bg-white/60 md:sticky md:top-[57px] md:h-[calc(100dvh-57px)] md:overflow-y-auto md:w-60 md:shrink-0 md:border-b-0 md:border-r">
            <PanelNav menu={menu} />
            {extra && <div className="border-t border-kayu-100 p-4 text-sm">{extra}</div>}
          </aside>
          <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
        </div>
      </div>
    </Notifikasi>
  );
}
