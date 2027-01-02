"use client";

import { useId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/**
 * Tombol submit yang meminta konfirmasi terlebih dahulu (mis. "Hapus produk ini?") lewat dialog bergaya website.
 * Kalimat pertama yang diakhiri "?" menjadi judul dialog, sisanya menjadi keterangan.
 */
export function ConfirmButton({
  message,
  children,
  className = "btn-danger-halus btn-sm",
  labelYa = "Ya, lanjutkan",
  nada = "bahaya",
  label,
}: {
  message: string;
  children: ReactNode;
  className?: string;
  labelYa?: string;
  nada?: "bahaya" | "sukses";
  /** Nama tombol untuk pembaca layar bila isinya hanya ikon. */
  label?: string;
}) {
  // Tanpa regex lookbehind agar tetap jalan di Safari iPhone versi lama.
  const tanya = message.indexOf("?");
  const judul = tanya >= 0 ? message.slice(0, tanya + 1) : message;
  const sisa = tanya >= 0 ? message.slice(tanya + 1).trim() : "";
  return (
    <TombolKonfirmasi className={className} judul={judul} pesan={sisa || null} labelYa={labelYa} nada={nada} label={label}>
      {children}
    </TombolKonfirmasi>
  );
}

/** Tombol submit biasa dengan status memproses (untuk <form action={serverAction}>). */
export function PendingButton({ children, className = "btn-primary" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined}>
      {pending ? (
        <>
          <span className="putar-muat" aria-hidden /> Memproses…
        </>
      ) : (
        children
      )}
    </button>
  );
}

/**
 * Tombol tindakan penting (hapus, batalkan, tandai lunas) dengan dialog konfirmasi bergaya website,
 * bukan kotak confirm() bawaan browser. Form baru dikirim setelah pengguna menekan tombol konfirmasi.
 * Nada "bahaya" = merah (hapus/batal), "sukses" = tindakan positif yang tidak bisa diulang (mis. tandai lunas),
 * "keluar" = keluar dari panel (warna madu, tidak ada data yang dihapus).
 */
export function TombolKonfirmasi({
  judul,
  pesan,
  labelYa,
  labelTidak = "Kembali",
  nada = "bahaya",
  label,
  children,
  className = "btn-outline btn-sm",
}: {
  judul: string;
  pesan?: ReactNode;
  labelYa: string;
  labelTidak?: string;
  nada?: "bahaya" | "sukses" | "keluar";
  /** Nama tombol untuk pembaca layar, bila isinya bisa tinggal ikon di layar sempit. */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const dialog = useRef<HTMLDialogElement>(null);
  const pemicu = useRef<HTMLButtonElement>(null);
  const id = useId();
  const bahaya = nada === "bahaya";
  return (
    <>
      <button ref={pemicu} type="button" aria-label={label} aria-haspopup="dialog" className={className} disabled={pending} onClick={() => dialog.current?.showModal()}>
        {pending ? "Memproses…" : children}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-judul`}
        aria-describedby={pesan ? `${id}-pesan` : undefined}
        className="dialog-konfirmasi overscroll-contain"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="p-6">
          <span
            className={`notif-ikon flex h-11 w-11 items-center justify-center rounded-full ring-1 ${
              bahaya ? "bg-red-100 text-red-700 ring-red-600/20" : nada === "keluar" ? "bg-madu-100 text-kayu-800 ring-madu-500/30" : "bg-green-100 text-green-700 ring-green-600/20"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {bahaya ? (
                <>
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M6 6l12 12" />
                </>
              ) : nada === "keluar" ? (
                <path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
              ) : (
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              )}
            </svg>
          </span>
          <h2 id={`${id}-judul`} className="mt-4 font-display text-xl font-bold text-kayu-950">{judul}</h2>
          {pesan && <div id={`${id}-pesan`} className="mt-2 text-sm leading-relaxed text-stone-600">{pesan}</div>}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-outline" autoFocus onClick={() => dialog.current?.close()}>
              {labelTidak}
            </button>
            <button
              type="button"
              data-konfirmasi
              className={bahaya ? "btn-danger" : "btn-dark"}
              onClick={() => {
                dialog.current?.close();
                pemicu.current?.form?.requestSubmit();
              }}
            >
              {labelYa}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
