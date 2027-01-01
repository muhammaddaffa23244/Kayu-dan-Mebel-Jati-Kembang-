"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { Icon, ikonKategori, type IconName } from "@/components/ui/Icon";

export type KategoriMenu = { nama_kategori: string; slug: string; jumlah: number };

const aktifPada = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : href === "/katalog" ? pathname.startsWith("/katalog") || pathname.startsWith("/kategori") || pathname.startsWith("/produk") : pathname.startsWith(href);

type TautanInfo = { href: string; ikon: IconName; label: string; ket: string };

/** Keterangan tiap menu utama: dipakai di menu laptop (panel turun) dan menu HP (teks kecil). */
const INFO = {
  beranda: {
    ket: "Halaman awal: kategori, model pilihan, dan cara order.",
    tautan: [
      { href: "/#cara-belanja", ikon: "struk", label: "Cara order", ket: "Enam langkah dari daftar sampai barang diterima" },
      { href: "/#budget", ikon: "dompet", label: "Sesuaikan dengan budget", ket: "Produk per rentang harga" },
      { href: "/#tanya-jawab", ikon: "chat", label: "Tanya jawab", ket: "Ongkir, pembayaran, dan pembatalan" },
    ] as TautanInfo[],
  },
  produk: { ket: "Pilih kategori, lalu buka produk untuk melihat ukuran, spesifikasi, dan harga per unit." },
  ulasan: {
    ket: "Rating dan cerita dari pembeli yang pesanannya sudah selesai.",
    tautan: [
      { href: "/ulasan", ikon: "bintang", label: "Semua ulasan", ket: "Baca sebelum memilih produk" },
      { href: "/#langkah-6", ikon: "ubah", label: "Cara memberi ulasan", ket: "Setelah pesanan Anda selesai" },
    ] as TautanInfo[],
  },
  tentang: {
    ket: "Cerita usaha, alamat pickup, dan formulir pesanan ukuran khusus.",
    tautan: [
      { href: "/tentang-kontak", ikon: "pohon", label: "Cerita Jati Kembang", ket: "Dari dagang kayu sampai mebel" },
      { href: "/tentang-kontak#lokasi", ikon: "lokasi", label: "Alamat dan peta", ket: "Tempat mengambil pesanan pickup" },
      { href: "/tentang-kontak#tanya", ikon: "penggaris", label: "Pesan ukuran khusus", ket: "Kirim ukuran, admin membalas dengan harga" },
    ] as TautanInfo[],
  },
};

const Panah = () => (
  <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 transition group-hover:rotate-180 group-focus-within:rotate-180" fill="currentColor">
    <path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4z" />
  </svg>
);

/** Panel turun saat menu disorot atau difokus. pt-3 menjembatani celah agar menu tidak tertutup saat kursor turun. */
/**
 * Panel turun dibuka lewat CSS (hover/fokus). Setelah salah satu tautannya diklik, panel ditutup
 * (fokus dilepas, dan li diberi data-tutup) supaya tidak menutupi bagian yang dituju. Panel bisa
 * terbuka lagi setelah kursor keluar dari menu atau menu difokus ulang.
 */
function tutupSetelahKlik(e: MouseEvent<HTMLDivElement>) {
  if (!(e.target as HTMLElement).closest("a")) return;
  const li = e.currentTarget.closest("li");
  if (!li) return;
  li.setAttribute("data-tutup", "");
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  const buka = () => li.removeAttribute("data-tutup");
  li.addEventListener("mouseleave", buka, { once: true });
  li.addEventListener("focusin", buka, { once: true });
}

function PanelTurun({ children, lebar = "w-80" }: { children: ReactNode; lebar?: string }) {
  return (
    <div
      onClick={tutupSetelahKlik}
      className={`invisible absolute left-1/2 top-full z-50 ${lebar} -translate-x-1/2 translate-y-2 pt-3 opacity-0 transition duration-300 ease-lentur group-focus-within:visible group-focus-within:translate-y-0 group-hover:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 group-data-[tutup]:invisible! group-data-[tutup]:opacity-0!`}
    >
      <div className="panel-melayang p-2">{children}</div>
    </div>
  );
}

function DaftarInfo({ ket, tautan }: { ket: string; tautan: TautanInfo[] }) {
  return (
    <>
      <p className="px-2.5 pb-2 pt-1.5 text-xs leading-relaxed text-stone-500">{ket}</p>
      {tautan.map((t) => (
        <Link prefetch={false} key={t.href} href={t.href} className="group/item flex items-center gap-3 rounded-xl p-2.5 transition-colors duration-200 hover:bg-kayu-50">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-kayu-50 text-kayu-800 ring-1 ring-kayu-200/70 transition-colors duration-200 group-hover/item:bg-madu-100 group-hover/item:text-kayu-900">
            <Icon name={t.ikon} className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t.label}</span>
            <span className="block text-xs text-stone-500">{t.ket}</span>
          </span>
        </Link>
      ))}
    </>
  );
}

/** Menu utama desktop: Beranda · Produk (dropdown kategori) · Ulasan · Tentang kami, masing-masing dengan keterangan singkat. */
export function NavMenu({ kategori }: { kategori: KategoriMenu[] }) {
  const pathname = usePathname();
  const kelas = (href: string) =>
    `relative flex items-center gap-1 rounded-full px-3.5 py-2 text-sm font-medium transition duration-300 hover:bg-white/[0.06] hover:text-white after:absolute after:inset-x-3.5 after:-bottom-[13px] after:h-0.5 after:origin-center after:rounded-full after:bg-madu-400 after:transition-transform after:duration-300 after:ease-lentur ${
      aktifPada(pathname, href) ? "text-white after:scale-x-100" : "text-kayu-200 after:scale-x-0 hover:after:scale-x-100"
    }`;

  return (
    <nav aria-label="Menu utama" className="hidden lg:block">
      <ul className="flex items-center gap-1">
        <li className="group relative">
          <Link prefetch={false} href="/" className={kelas("/")} aria-current={pathname === "/" ? "page" : undefined} aria-haspopup="true">
            Beranda <Panah />
          </Link>
          <PanelTurun>
            <DaftarInfo {...INFO.beranda} />
          </PanelTurun>
        </li>
        <li className="group relative">
          <Link prefetch={false} href="/katalog" className={kelas("/katalog")} aria-haspopup="true">
            Produk <Panah />
          </Link>
          <PanelTurun>
              <p className="px-2.5 pb-2 pt-1.5 text-xs leading-relaxed text-stone-500">{INFO.produk.ket}</p>
              {kategori.map((k) => (
                <Link prefetch={false} key={k.slug} href={`/kategori/${k.slug}`} className="group/item flex items-center gap-3 rounded-xl p-2.5 transition-colors duration-200 hover:bg-kayu-50">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-kayu-50 text-kayu-800 ring-1 ring-kayu-200/70 transition-colors duration-200 group-hover/item:bg-madu-100 group-hover/item:text-kayu-900">
                    <Icon name={ikonKategori(k.slug)} className="h-5 w-5" />
                  </span>
                  <span className="flex-1 text-sm font-semibold">{k.nama_kategori}</span>
                  <span className="text-xs text-stone-500">{k.jumlah} produk</span>
                </Link>
              ))}
              <Link prefetch={false} href="/katalog" className="group/semua mt-1 flex items-center justify-between rounded-xl bg-kayu-50 px-3 py-2.5 text-sm font-semibold text-kayu-800 transition hover:bg-kayu-100">
                Lihat semua produk <Icon name="panah" className="h-4 w-4 transition-transform duration-200 group-hover/semua:translate-x-0.5" />
              </Link>
          </PanelTurun>
        </li>
        <li className="group relative">
          <Link prefetch={false} href="/ulasan" className={kelas("/ulasan")} aria-current={pathname === "/ulasan" ? "page" : undefined} aria-haspopup="true">
            Ulasan <Panah />
          </Link>
          <PanelTurun>
            <DaftarInfo {...INFO.ulasan} />
          </PanelTurun>
        </li>
        <li className="group relative">
          <Link prefetch={false} href="/tentang-kontak" className={kelas("/tentang-kontak")} aria-current={pathname === "/tentang-kontak" ? "page" : undefined} aria-haspopup="true">
            Tentang kami <Panah />
          </Link>
          <PanelTurun>
            <DaftarInfo {...INFO.tentang} />
          </PanelTurun>
        </li>
      </ul>
    </nav>
  );
}

/** Isi menu HP (di dalam panel hamburger). */
export function NavMenuHp({ kategori, masuk }: { kategori: KategoriMenu[]; masuk: boolean }) {
  const pathname = usePathname();
  const kelas = (href: string) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${aktifPada(pathname, href) ? "bg-kayu-100 font-semibold text-kayu-950" : "hover:bg-kayu-50"}`;
  const utama = (href: string, label: string, ket: string) => (
    <Link prefetch={false} href={href} className={`block rounded-lg px-3 py-2.5 text-sm ${aktifPada(pathname, href) ? "bg-kayu-100 text-kayu-950" : "hover:bg-kayu-50"}`}>
      <span className="block font-semibold">{label}</span>
      <span className="mt-0.5 block text-xs leading-snug text-stone-500">{ket}</span>
    </Link>
  );
  return (
    <nav aria-label="Menu" className="absolute left-0 top-12 z-50 max-h-[80vh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto panel-melayang p-2">
      <Link prefetch={false} href="/#cara-belanja" className="mb-1 flex items-center gap-3 rounded-xl bg-madu-100/60 px-3 py-2.5 text-sm ring-1 ring-madu-300/70 hover:bg-madu-100">
        <Icon name="struk" className="h-5 w-5 shrink-0 text-madu-700" />
        <span>
          <span className="block font-semibold text-kayu-950">Cara order</span>
          <span className="block text-xs text-stone-600">Enam langkah dari daftar sampai barang diterima</span>
        </span>
      </Link>
      {utama("/", "Beranda", INFO.beranda.ket)}
      {utama("/katalog", "Produk", INFO.produk.ket)}
      <div className="mb-1 ml-3 border-l border-kayu-100 pl-2">
        {kategori.map((k) => (
          <Link prefetch={false} key={k.slug} href={`/kategori/${k.slug}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-stone-600 hover:bg-kayu-50">
            <Icon name={ikonKategori(k.slug)} className="h-4 w-4 text-madu-600" /> {k.nama_kategori}
          </Link>
        ))}
      </div>
      {utama("/ulasan", "Ulasan", INFO.ulasan.ket)}
      {utama("/tentang-kontak", "Tentang kami", INFO.tentang.ket)}
      <hr className="my-2 border-kayu-100" />
      <Link prefetch={false} href="/pesanan-saya" className={kelas("/pesanan-saya")}>Pesanan saya</Link>
      <Link prefetch={false} href="/pesanan-khusus" className={kelas("/pesanan-khusus")}>Pesanan khusus saya</Link>
      {masuk ? (
        <Link prefetch={false} href="/akun" className={kelas("/akun")}>Akun saya</Link>
      ) : (
        <div className="grid grid-cols-2 gap-2 p-2">
          <Link prefetch={false} href="/masuk" className="btn-outline btn-sm">Masuk</Link>
          <Link prefetch={false} href="/daftar" className="btn-accent btn-sm">Daftar</Link>
        </div>
      )}
    </nav>
  );
}
