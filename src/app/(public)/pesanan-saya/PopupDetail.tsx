"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";

/**
 * Detail pesanan sebagai popup, bukan bagian di bawah daftar yang harus digulir.
 * Popup mengikuti alamat (?kode=...), jadi tombol Kembali, muat ulang, dan tautan dari email tetap bekerja.
 * Ditutup lewat tombol silang, tombol Esc, atau klik di luar kartu: alamat kembali ke daftar pesanan.
 */
export function PopupDetail({
  urlTutup,
  judul,
  keterangan,
  aksi,
  children,
}: {
  urlTutup: string;
  judul: ReactNode;
  keterangan: ReactNode;
  aksi?: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isi = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const idJudul = useId();
  const idKet = useId();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (!d.open) d.showModal();
    // Halaman di belakang popup tidak ikut bergulir.
    const html = document.documentElement;
    const semula = html.style.overflow;
    html.style.overflow = "hidden";
    // Tombol "Konfirmasi diterima" / "Beri ulasan" membuka popup tepat di bagiannya.
    const hash = window.location.hash.slice(1);
    if (hash && /^[a-z-]+$/.test(hash)) {
      // Hanya isi popup yang digulir; scrollIntoView ikut menggeser kepala popup sampai terpotong.
      const kotak = isi.current;
      const target = kotak?.querySelector<HTMLElement>(`#${hash}`);
      if (kotak && target)
        requestAnimationFrame(() => {
          kotak.scrollTop += target.getBoundingClientRect().top - kotak.getBoundingClientRect().top - 16;
        });
    }
    return () => {
      html.style.overflow = semula;
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={idJudul}
      aria-describedby={idKet}
      className="dialog-pesanan"
      // Kotak konfirmasi di dalam popup juga memicu "close"; hanya penutupan popup ini yang kembali ke daftar.
      onClose={(e) => e.target === e.currentTarget && router.replace(urlTutup, { scroll: false })}
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <header className="dialog-pesanan-kepala">
        <span aria-hidden className="dialog-pesanan-pegangan" />
        <div className="min-w-0 flex-1">
          {/* Fokus awal di judul, bukan di tombol pertama, supaya tidak ada tombol yang tampak terpilih sendiri. */}
          <h2
            id={idJudul}
            tabIndex={-1}
            autoFocus
            className="flex flex-wrap items-center gap-x-3 gap-y-1 font-display text-xl font-bold text-kayu-950 outline-none"
          >
            {judul}
          </h2>
          <p id={idKet} className="mt-1 text-sm text-stone-600">
            {keterangan}
          </p>
          {aksi && <div className="mt-3 flex flex-wrap gap-2">{aksi}</div>}
        </div>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Tutup detail pesanan" className="dialog-pesanan-tutup">
          <Icon name="tutup" className="h-5 w-5" />
        </button>
      </header>
      <div ref={isi} className="dialog-pesanan-isi">
        {children}
      </div>
    </dialog>
  );
}
