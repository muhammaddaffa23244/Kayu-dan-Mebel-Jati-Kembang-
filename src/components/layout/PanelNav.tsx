"use client";

import { GulirKeAnchor } from "@/components/GulirKeAnchor";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import { CariCepat } from "./CariCepat";
import { TombolKeluar } from "./TombolKeluar";

export type MenuPanel = {
  href: string;
  label: string;
  exact?: boolean;
  ikon?: IconName;
  /** Nama kelompok menu (mis. "Penjualan"). Menu tanpa grup tampil paling atas. */
  grup?: string;
  /** Jumlah hal yang perlu ditindaklanjuti (badge). */
  jumlah?: number;
  ketJumlah?: string;
};

/** Titik berputar kecil di menu yang baru diklik selama halamannya dimuat: klik terasa langsung ditanggapi. */
function TandaMuat() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`tanda-muat${pending ? " sedang" : ""}`} />;
}

const aktifUntuk = (m: MenuPanel, path: string) => (m.exact ? path === m.href : path === m.href || path.startsWith(m.href + "/"));

const inisial = (nama: string) =>
  nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase())
    .join("") || "?";

/**
 * Kerangka interaktif panel Admin & Superadmin:
 * - Sidebar "meja kerja jati" (menu berkelompok + ikon + badge) yang menempel di layar laptop/PC.
 * - Bilah atas berisi posisi halaman, tautan ke website, akun, dan tombol Keluar.
 * - Di HP/tablet, sidebar menjadi laci yang dibuka dengan tombol menu.
 */
export function PanelFrame({
  menu,
  peran,
  peranSingkat,
  nama,
  email,
  akunHref,
  logoutAction,
  extra,
  children,
}: {
  menu: MenuPanel[];
  peran: string;
  peranSingkat: string;
  nama: string;
  email: string;
  akunHref: string;
  logoutAction: () => Promise<void>;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const path = usePathname();
  const [laci, setLaci] = useState(false);
  const tombolMenu = useRef<HTMLButtonElement>(null);

  // Menu yang paling cocok dengan alamat sekarang (yang terpanjang menang, mis. /admin/produk vs /admin).
  const halamanAkun: MenuPanel = { href: akunHref, label: "Akun saya", ikon: "user" };
  const sekarang = [...menu, halamanAkun].filter((m) => aktifUntuk(m, path)).sort((a, b) => b.href.length - a.href.length)[0];

  // Laci terbuka: kunci guliran halaman di belakangnya dan tutup dengan tombol Esc.
  useEffect(() => {
    if (!laci) return;
    const html = document.documentElement;
    const semula = html.style.overflow;
    html.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLaci(false);
        tombolMenu.current?.focus();
      }
    };
    window.addEventListener("keydown", esc);
    return () => {
      html.style.overflow = semula;
      window.removeEventListener("keydown", esc);
    };
  }, [laci]);

  // Layar melebar ke ukuran laptop (sidebar menempel): laci tidak lagi relevan.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 64rem)");
    const ubah = () => mq.matches && setLaci(false);
    mq.addEventListener("change", ubah);
    return () => mq.removeEventListener("change", ubah);
  }, []);

  const tanpaGrup = menu.filter((m) => !m.grup);
  const grup = [...new Set(menu.filter((m) => m.grup).map((m) => m.grup as string))];

  const itemMenu = (m: MenuPanel) => {
    const aktif = m === sekarang;
    return (
      <li key={m.href}>
        <Link prefetch={false}
          href={m.href}
          onClick={() => setLaci(false)}
          aria-current={aktif ? "page" : undefined}
          aria-label={m.jumlah ? `${m.label}, ${m.jumlah} ${m.ketJumlah ?? "perlu ditindaklanjuti"}` : undefined}
          className="menu-panel group"
        >
          {m.ikon && <Icon name={m.ikon} className="h-[18px] w-[18px] shrink-0" aria-hidden />}
          <span className="min-w-0 flex-1 truncate">{m.label}</span>
          <TandaMuat />
          {m.jumlah ? (
            <span aria-hidden className="badge-menu">
              {m.jumlah > 99 ? "99+" : m.jumlah}
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 pt-5 pb-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-b from-madu-400 to-madu-600 text-kayu-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.35)]">
          <Icon name="pohon" className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0 leading-tight">
          <Link prefetch={false} href="/" className="font-display text-lg font-semibold text-white" onClick={() => setLaci(false)}>
            Jati Kembang
          </Link>
          <p className="truncate text-xs text-kayu-300">{peran}</p>
        </div>
      </div>

      <nav aria-label="Menu pengelolaan" className="nav-gulir flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
        <ul className="space-y-0.5">{tanpaGrup.map(itemMenu)}</ul>
        {grup.map((g) => (
          <div key={g} className="mt-5">
            <p className="px-3 pb-1.5 text-xs font-medium text-kayu-400">{g}</p>
            <ul className="space-y-0.5">{menu.filter((m) => m.grup === g).map(itemMenu)}</ul>
          </div>
        ))}
        {extra && <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-xs text-kayu-200">{extra}</div>}
      </nav>

      <div className="border-t border-white/10 p-3">
        <Link prefetch={false}
          href={akunHref}
          onClick={() => setLaci(false)}
          aria-current={path === akunHref ? "page" : undefined}
          className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[0.06] aria-[current=page]:bg-white/[0.08]"
        >
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kayu-700 text-sm font-semibold text-madu-100 ring-1 ring-white/15">
            {inisial(nama)}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-semibold text-white">{nama}</span>
            <span className="block truncate text-xs text-kayu-300">{email}</span>
          </span>
          <span className="sr-only">Akun saya</span>
          <Icon name="gerigi" className="h-4 w-4 shrink-0 text-kayu-400" aria-hidden />
        </Link>
      </div>
    </div>
  );

  const adaKop = Boolean(sekarang?.ikon && sekarang.href.split("/").filter(Boolean).length > 1);

  return (
    <div className="panel-ui min-h-dvh bg-kayu-50/60 lg:flex">
      {/* Latar gelap saat laci terbuka (HP/tablet) */}
      <div
        aria-hidden
        onClick={() => setLaci(false)}
        className={`no-print fixed inset-0 z-40 bg-kayu-950/55 transition-opacity duration-200 lg:hidden ${laci ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      {/*
        Satu sidebar untuk semua ukuran layar: menempel di kiri pada laptop/PC,
        menjadi laci yang bergeser masuk pada HP/tablet (tersembunyi dari pembaca layar & tombol Tab saat tertutup).
      */}
      <aside
        id="laci-panel"
        className={`sidebar-jati no-print fixed inset-y-0 left-0 z-50 w-[min(18rem,85vw)] transition-[translate,visibility,box-shadow] duration-300 ease-[var(--ease-lentur)] lg:visible lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-[17rem] lg:shrink-0 lg:translate-x-0 lg:shadow-none lg:transition-none ${
          laci ? "visible translate-x-0 shadow-2xl" : "invisible -translate-x-full"
        }`}
      >
        <button
          type="button"
          onClick={() => setLaci(false)}
          aria-label="Tutup menu"
          className="absolute top-5 right-3 grid h-9 w-9 place-items-center rounded-full text-kayu-200 transition hover:bg-white/10 lg:hidden"
        >
          <Icon name="tutup" className="h-5 w-5" aria-hidden />
        </button>
        {sidebar}
      </aside>

      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 border-b border-kayu-100 bg-white">
          <div className="flex h-16 items-center gap-3 px-4 md:px-8">
            <button
              ref={tombolMenu}
              type="button"
              onClick={() => setLaci(true)}
              aria-label="Buka menu"
              aria-expanded={laci}
              aria-controls="laci-panel"
              className="-ml-1 grid h-10 w-10 place-items-center rounded-xl text-kayu-800 transition hover:bg-kayu-50 lg:hidden"
            >
              <Icon name="menu" className="h-5 w-5" aria-hidden />
            </button>
            <nav aria-label="Posisi halaman" className="min-w-0 flex-1">
              <ol className="flex min-w-0 items-center gap-2 text-sm">
                <li className="hidden shrink-0 text-stone-500 sm:block">{peranSingkat}</li>
                {sekarang && (
                  <>
                    <li aria-hidden className="hidden text-kayu-300 sm:block">/</li>
                    <li className="flex min-w-0 items-center gap-2 font-semibold text-kayu-950">
                      {sekarang.ikon && <Icon name={sekarang.ikon} className="h-4 w-4 shrink-0 text-madu-600" aria-hidden />}
                      <span className="truncate">{sekarang.label}</span>
                    </li>
                  </>
                )}
              </ol>
            </nav>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <CariCepat menu={menu} akunHref={akunHref} />
              <Link prefetch={false}
                href="/"
                target="_blank"
                rel="noopener"
                className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-stone-600 transition hover:bg-kayu-50 hover:text-kayu-900 md:inline-flex"
              >
                Lihat website <Icon name="tautanLuar" className="h-4 w-4" aria-hidden />
              </Link>
              <Link prefetch={false}
                href={akunHref}
                title={`Akun saya: ${nama} (${email})`}
                className="grid h-9 w-9 place-items-center rounded-full bg-kayu-800 text-xs font-semibold text-madu-100 ring-2 ring-white transition hover:bg-kayu-700"
              >
                <span aria-hidden>{inisial(nama)}</span>
                <span className="sr-only">Akun saya</span>
              </Link>
              <TombolKeluar aksi={logoutAction} className="btn-outline btn-sm">
                <Icon name="keluar" className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Keluar</span>
              </TombolKeluar>
            </div>
          </div>
        </header>
        {/* Kop halaman: pita madu tipis selebar kolom isi (tidak terpotong di tepi kolom tengah), dengan ikon menu
            yang sedang dibuka di sisi kanan isi. Dashboard tidak memakainya karena sudah punya spanduk kayu gelap. */}
        <div className="relative isolate">
          {adaKop && <div aria-hidden className="kop-panel" />}
          <GulirKeAnchor />
          <main className="relative isolate mx-auto w-full max-w-[1600px] min-w-0 min-[137.5rem]:max-w-[min(88%,2400px)] p-4 sm:p-6 lg:p-8 2xl:px-10">
            {adaKop && <Icon name={sekarang!.ikon!} className="kop-panel-ikon" aria-hidden />}
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
