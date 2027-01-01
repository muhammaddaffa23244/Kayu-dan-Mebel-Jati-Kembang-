"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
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

/** Baris "Bahan utama: kayu jati." menjadi pasangan label–isi; baris lain tetap catatan biasa. */
function pecahSpesifikasi(teks: string) {
  const pasangan: { label: string; isi: string }[] = [];
  const catatan: string[] = [];
  for (const baris of teks.split(/\r?\n/).map((b) => b.trim().replace(/^[-•*]\s*/, "")).filter(Boolean)) {
    const m = baris.match(/^([^:]{2,28}):\s*(.+)$/);
    if (m) pasangan.push({ label: m[1].trim(), isi: m[2].trim().replace(/\.$/, "") });
    else catatan.push(baris);
  }
  return { pasangan, catatan };
}

/**
 * Judul kartu produk (beranda, katalog, kategori, produk serupa): klik biasa membuka pop-up detail (tanpa pindah halaman),
 * sedangkan Ctrl/⌘-klik, klik tengah, dan mesin pencari tetap memakai tautan /produk/slug.
 * Isi pop-up baru dibuat saat dibuka, jadi halaman tidak bertambah berat.
 */
export function LihatCepat({ produk, className, children }: { produk: DataLihatCepat; className?: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [buka, setBuka] = useState(false);
  const [deskripsiPenuh, setDeskripsiPenuh] = useState(false);
  const riwayat = useRef(false);
  const idJudul = useId();
  const href = `/produk/${produk.slug}`;

  // Tombol "kembali" di HP menutup pop-up, bukan meninggalkan halaman.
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
    setDeskripsiPenuh(false);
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

  const { pasangan, catatan } = buka ? pecahSpesifikasi(produk.spesifikasi) : { pasangan: [], catatan: [] };
  const deskripsiPanjang = produk.deskripsi.length > 180;

  return (
    <>
      <Link href={href} prefetch={false} className={className} onClick={bukaPopup} aria-haspopup="dialog">
        {children}
      </Link>
      <dialog
        ref={dialog}
        aria-labelledby={idJudul}
        className="dialog-produk"
        onClose={saatTutup}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        {buka && (
          <>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Tutup" className="dialog-produk-tutup">
              <Icon name="tutup" className="h-5 w-5" />
            </button>
            <div className="dialog-produk-isi">
              {/* Foto dengan label harga gantung, seperti label di bengkel mebel */}
              <figure className="dialog-produk-foto">
                {produk.gambar ? (
                  <Image src={produk.gambar} alt={produk.alt} width={600} height={450} sizes="(min-width: 768px) 30rem, 100vw" />
                ) : (
                  <div className="placeholder-img h-full">
                    <span>Foto produk belum tersedia</span>
                  </div>
                )}
                <p className="label-harga" aria-label={`Harga ${formatRupiah(produk.harga)} per unit`}>
                  <span className="font-display text-xl leading-none tabular-nums text-kayu-950 sm:text-2xl">{formatRupiah(produk.harga)}</span>
                  <span className="mt-1 block text-[11px] text-kayu-700">per unit</span>
                </p>
                <figcaption className="absolute bottom-3 left-3 rounded-full bg-kayu-950/75 px-3 py-1 text-xs font-semibold text-kayu-50">
                  {produk.nama_kategori}
                </figcaption>
              </figure>

              <div className="dialog-produk-teks">
                <div className="px-5 pb-6 pt-5 sm:px-7 sm:pt-7">
                  <h2 id={idJudul} className="pr-10 font-display text-[1.75rem] font-semibold leading-[1.1] text-kayu-950 sm:text-[2.1rem]">
                    {produk.nama_produk}
                  </h2>
                  <p className="mt-2 text-sm text-stone-600">
                    {produk.jumlah_ulasan > 0 && produk.rating_rata !== null ? (
                      <>
                        <span className="text-madu-500" aria-hidden>★</span> {Number(produk.rating_rata).toFixed(1).replace(".", ",")} dari {produk.jumlah_ulasan} ulasan
                      </>
                    ) : (
                      "Belum ada ulasan"
                    )}
                  </p>

                  <dl className="mt-5 grid grid-cols-2 gap-2">
                    <div className={`spek-kotak ${produk.ukuran.length > 22 ? "col-span-2" : ""}`}>
                      <dt>Ukuran</dt>
                      <dd>{produk.ukuran}</dd>
                    </div>
                    {pasangan.map((s) => (
                      <div key={s.label} className={`spek-kotak ${s.isi.length > 22 ? "col-span-2" : ""}`}>
                        <dt>{s.label}</dt>
                        <dd>{s.isi}</dd>
                      </div>
                    ))}
                  </dl>

                  {catatan.length > 0 && (
                    <ul className="mt-4 space-y-1.5 text-sm leading-relaxed text-stone-700">
                      {catatan.map((c) => (
                        <li key={c} className="flex gap-2.5">
                          <span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-kayu-300" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-5 border-t border-kayu-100 pt-4">
                    <p className={`whitespace-pre-line text-sm leading-relaxed text-stone-700 ${deskripsiPanjang && !deskripsiPenuh ? "line-clamp-3" : ""}`}>
                      {produk.deskripsi}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold text-kayu-800">
                      {deskripsiPanjang && (
                        <button type="button" onClick={() => setDeskripsiPenuh((v) => !v)} aria-expanded={deskripsiPenuh} className="underline-offset-4 hover:underline">
                          {deskripsiPenuh ? "Ringkas" : "Baca selengkapnya"}
                        </button>
                      )}
                      <a href={href} className="underline-offset-4 hover:underline">
                        Ulasan dan tanya jawab
                      </a>
                    </div>
                  </div>
                </div>

                <div className="dialog-produk-beli">
                  <FormBeli action={tambahKeKeranjang} idProduk={produk.id_produk} harga={produk.harga} ringkas />
                </div>
              </div>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
