"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { tambahKeKeranjang } from "@/actions/keranjang";
import { FormBeli } from "@/app/(public)/produk/[slug]/FormBeli";
import { Icon } from "@/components/ui/Icon";
import { formatRupiah } from "@/lib/format";

export type DataLihatCepat = {
  id_produk: number;
  nama_produk: string;
  slug: string;
  harga: number;
  ukuran: string;
  spesifikasi: string;
  deskripsi: string;
  gambar: string | null;
  alt: string;
  nama_kategori: string;
  rating_rata: number | null;
  jumlah_ulasan: number;
};

/**
 * Judul kartu produk (beranda, katalog, kategori, produk serupa): klik biasa membuka pop-up spesifikasi (tanpa pindah halaman),
 * sedangkan Ctrl/⌘-klik, klik tengah, dan mesin pencari tetap memakai tautan /produk/slug.
 * Isi pop-up baru dibuat saat dibuka, jadi halaman tidak bertambah berat.
 */
export function LihatCepat({ produk, className, children }: { produk: DataLihatCepat; className?: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [buka, setBuka] = useState(false);
  const riwayat = useRef(false);
  const href = `/produk/${produk.slug}`;

  // Tombol "kembali" di HP menutup pop-up, bukan meninggalkan beranda.
  useEffect(() => {
    if (!buka) return;
    const kembali = () => {
      riwayat.current = false;
      dialog.current?.close();
    };
    window.addEventListener("popstate", kembali);
    return () => window.removeEventListener("popstate", kembali);
  }, [buka]);

  function bukaPopup(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setBuka(true);
    dialog.current?.showModal();
    window.history.pushState({ ...window.history.state, lihatCepat: produk.slug }, "");
    riwayat.current = true;
  }

  function saatTutup() {
    setBuka(false);
    if (riwayat.current) {
      riwayat.current = false;
      window.history.back();
    }
  }

  return (
    <>
      <Link href={href} className={className} onClick={bukaPopup} aria-haspopup="dialog">
        {children}
      </Link>
      <dialog
        ref={dialog}
        aria-label={`Spesifikasi ${produk.nama_produk}`}
        className="dialog-produk overscroll-contain"
        onClose={saatTutup}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        {buka && (
          <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="relative bg-kayu-50">
              {produk.gambar ? (
                // eslint-disable-next-line @next/next/no-img-element -- gambar disajikan lewat route handler
                <img src={produk.gambar} alt={produk.alt} width={600} height={450} className="aspect-[4/3] w-full object-cover md:h-full md:aspect-auto" />
              ) : (
                <div className="placeholder-img aspect-[4/3] md:h-full">
                  <span>Foto produk belum tersedia</span>
                </div>
              )}
            </div>
            <div className="flex max-h-[min(80vh,40rem)] flex-col overflow-y-auto p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold text-kayu-700">{produk.nama_kategori}</p>
                <button
                  type="button"
                  onClick={() => dialog.current?.close()}
                  aria-label="Tutup"
                  className="-mr-2 -mt-2 rounded-full p-2 text-stone-500 transition-colors hover:bg-kayu-50 hover:text-kayu-900"
                >
                  <Icon name="tutup" className="h-5 w-5" />
                </button>
              </div>
              <h2 className="font-display text-2xl leading-tight text-kayu-950 sm:text-3xl">{produk.nama_produk}</h2>
              {produk.jumlah_ulasan > 0 && produk.rating_rata !== null && (
                <p className="mt-1 text-sm text-stone-600">
                  ★ {Number(produk.rating_rata).toFixed(1)} dari {produk.jumlah_ulasan} ulasan
                </p>
              )}
              <p className="mt-3 font-display text-3xl tabular-nums text-kayu-800">{formatRupiah(produk.harga)}</p>
              <p className="text-xs text-stone-500">Harga per unit</p>

              <dl className="mt-4 divide-y divide-kayu-100 border-y border-kayu-100 text-sm">
                <div className="flex gap-4 py-2"><dt className="w-24 shrink-0 text-stone-500">Ukuran</dt><dd className="font-medium">{produk.ukuran}</dd></div>
                <div className="flex gap-4 py-2"><dt className="w-24 shrink-0 text-stone-500">Kategori</dt><dd className="font-medium">{produk.nama_kategori}</dd></div>
              </dl>

              <h3 className="mt-4 text-sm font-semibold text-kayu-950">Spesifikasi</h3>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-stone-700">{produk.spesifikasi}</p>
              <h3 className="mt-4 text-sm font-semibold text-kayu-950">Deskripsi</h3>
              <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-stone-700">{produk.deskripsi}</p>

              <div className="mt-5">
                <FormBeli action={tambahKeKeranjang} idProduk={produk.id_produk} harga={produk.harga} />
              </div>
              <a href={href} className="mt-3 inline-flex items-center gap-1 self-start text-sm font-semibold text-kayu-800 underline-offset-4 hover:underline">
                Lihat halaman produk lengkap (ulasan &amp; tanya jawab) <Icon name="panah" className="h-4 w-4" />
              </a>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
