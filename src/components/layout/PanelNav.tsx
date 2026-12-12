"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type MenuPanel = { href: string; label: string; exact?: boolean; /** Jumlah hal yang perlu ditindaklanjuti (badge). */ jumlah?: number; ketJumlah?: string };

export function PanelNav({ menu }: { menu: MenuPanel[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Menu pengelolaan" className="flex gap-1 overflow-x-auto p-3 md:flex-col">
      {menu.map((m) => {
        const aktif = m.exact ? path === m.href : path === m.href || path.startsWith(m.href + "/");
        return (
          <Link
            key={m.href}
            href={m.href}
            aria-current={aktif ? "page" : undefined}
            aria-label={m.jumlah ? `${m.label}, ${m.jumlah} ${m.ketJumlah ?? "perlu ditindaklanjuti"}` : undefined}
            className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm transition ${
              aktif
                ? "bg-gradient-to-b from-kayu-700 to-kayu-900 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_6px_14px_-6px_rgb(43_29_18/0.5)]"
                : "font-medium text-stone-700 hover:bg-white"
            }`}
          >
            <span>{m.label}</span>
            {m.jumlah ? (
              <span
                aria-hidden
                className={`min-w-6 rounded-full px-1.5 text-center text-xs font-bold leading-6 ${
                  aktif ? "bg-madu-400 text-kayu-950" : "bg-kayu-800 text-white"
                }`}
              >
                {m.jumlah > 99 ? "99+" : m.jumlah}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
