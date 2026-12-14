"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, ikonKategori } from "@/components/ui/Icon";

export type KategoriMenu = { nama_kategori: string; slug: string; jumlah: number };

const aktifPada = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : href === "/katalog" ? pathname.startsWith("/katalog") || pathname.startsWith("/kategori") || pathname.startsWith("/produk") : pathname.startsWith(href);

/** Menu utama desktop: Beranda · Produk (dropdown kategori) · Ulasan · Tentang kami. */
export function NavMenu({ kategori }: { kategori: KategoriMenu[] }) {
  const pathname = usePathname();
  const kelas = (href: string) =>
    `relative flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition duration-300 hover:bg-white/[0.06] hover:text-white after:absolute after:inset-x-3.5 after:-bottom-[13px] after:h-0.5 after:origin-center after:rounded-full after:bg-madu-400 after:transition-transform after:duration-300 after:ease-lentur ${
      aktifPada(pathname, href) ? "text-white after:scale-x-100" : "text-kayu-200 after:scale-x-0 hover:after:scale-x-100"
    }`;

  return (
    <nav aria-label="Menu utama" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        <li><Link href="/" className={kelas("/")} aria-current={pathname === "/" ? "page" : undefined}>Beranda</Link></li>
        <li className="group relative">
          <Link href="/katalog" className={kelas("/katalog")} aria-haspopup="true">
            Produk
            <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 transition group-hover:rotate-180 group-focus-within:rotate-180" fill="currentColor">
              <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
            </svg>
          </Link>
          {/* pt-3 menjembatani celah agar menu tidak tertutup saat kursor turun */}
          <div className="invisible absolute left-1/2 top-full z-50 w-80 -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition duration-300 ease-lentur group-focus-within:visible group-focus-within:translate-y-0 group-hover:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
            <div className="panel-melayang p-2">
              {kategori.map((k) => (
                <Link key={k.slug} href={`/kategori/${k.slug}`} className="group/item flex items-center gap-3 rounded-xl p-2.5 transition duration-200 hover:translate-x-1 hover:bg-kayu-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-kayu-50 to-kayu-100 text-kayu-800 ring-1 ring-kayu-200/70 transition duration-300 ease-lentur group-hover/item:-rotate-6 group-hover/item:scale-110 group-hover/item:from-madu-100 group-hover/item:to-madu-300/60">
                    <Icon name={ikonKategori(k.slug)} className="h-5 w-5" />
                  </span>
                  <span className="flex-1 text-sm font-semibold">{k.nama_kategori}</span>
                  <span className="text-xs text-stone-500">{k.jumlah} produk</span>
                </Link>
              ))}
              <Link href="/katalog" className="group/semua mt-1 flex items-center justify-between rounded-xl bg-kayu-50 px-3 py-2.5 text-sm font-semibold text-kayu-800 transition hover:bg-kayu-100">
                Lihat semua produk <Icon name="panah" className="h-4 w-4 transition duration-300 ease-lentur group-hover/semua:translate-x-1" />
              </Link>
            </div>
          </div>
        </li>
        <li><Link href="/ulasan" className={kelas("/ulasan")} aria-current={pathname === "/ulasan" ? "page" : undefined}>Ulasan</Link></li>
        <li><Link href="/tentang-kontak" className={kelas("/tentang-kontak")} aria-current={pathname === "/tentang-kontak" ? "page" : undefined}>Tentang kami</Link></li>
      </ul>
    </nav>
  );
}

/** Isi menu HP (di dalam panel hamburger). */
export function NavMenuHp({ kategori, masuk }: { kategori: KategoriMenu[]; masuk: boolean }) {
  const pathname = usePathname();
  const kelas = (href: string) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${aktifPada(pathname, href) ? "bg-kayu-100 font-semibold text-kayu-950" : "hover:bg-kayu-50"}`;
  return (
    <nav aria-label="Menu" className="absolute left-0 top-12 z-50 max-h-[80vh] w-72 overflow-y-auto panel-melayang p-2">
      <Link href="/" className={kelas("/")}>Beranda</Link>
      <Link href="/katalog" className={kelas("/katalog")}>Produk</Link>
      <div className="mb-1 ml-3 border-l border-kayu-100 pl-2">
        {kategori.map((k) => (
          <Link key={k.slug} href={`/kategori/${k.slug}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-600 hover:bg-kayu-50">
            <Icon name={ikonKategori(k.slug)} className="h-4 w-4 text-madu-600" /> {k.nama_kategori}
          </Link>
        ))}
      </div>
      <Link href="/ulasan" className={kelas("/ulasan")}>Ulasan</Link>
      <Link href="/tentang-kontak" className={kelas("/tentang-kontak")}>Tentang kami</Link>
      <hr className="my-2 border-kayu-100" />
      <Link href="/pesanan-saya" className={kelas("/pesanan-saya")}>Pesanan saya</Link>
      <Link href="/pesanan-khusus" className={kelas("/pesanan-khusus")}>Pesanan khusus saya</Link>
      {masuk ? (
        <Link href="/akun" className={kelas("/akun")}>Akun saya</Link>
      ) : (
        <div className="grid grid-cols-2 gap-2 p-2">
          <Link href="/masuk" className="btn-outline btn-sm">Masuk</Link>
          <Link href="/daftar" className="btn-accent btn-sm">Daftar</Link>
        </div>
      )}
    </nav>
  );
}
