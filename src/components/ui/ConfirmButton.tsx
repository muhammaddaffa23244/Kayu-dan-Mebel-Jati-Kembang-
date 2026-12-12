"use client";

import { useId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Tombol submit yang meminta konfirmasi terlebih dahulu (mis. "Hapus produk ini?"). */
export function ConfirmButton({
  message,
  children,
  className = "btn-danger btn-sm",
}: {
  message: string;
  children: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "Memproses…" : children}
    </button>
  );
}

/** Tombol submit biasa dengan status memproses (untuk <form action={serverAction}>). */
export function PendingButton({ children, className = "btn-primary" }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? "Memproses…" : children}
    </button>
  );
}

/**
 * Tombol tindakan berbahaya (mis. batalkan pesanan) dengan dialog konfirmasi bergaya website,
 * bukan kotak confirm() bawaan browser. Form baru dikirim setelah pengguna menekan tombol merah.
 */
export function TombolKonfirmasi({
  judul,
  pesan,
  labelYa,
  labelTidak = "Kembali",
  children,
  className = "btn-outline btn-sm",
}: {
  judul: string;
  pesan: ReactNode;
  labelYa: string;
  labelTidak?: string;
  children: ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  const dialog = useRef<HTMLDialogElement>(null);
  const pemicu = useRef<HTMLButtonElement>(null);
  const id = useId();
  return (
    <>
      <button ref={pemicu} type="button" className={className} disabled={pending} onClick={() => dialog.current?.showModal()}>
        {pending ? "Memproses…" : children}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`${id}-judul`}
        aria-describedby={`${id}-pesan`}
        className="dialog-konfirmasi"
        data-lenis-prevent
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="p-6">
          <span className="notif-ikon flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-red-700 ring-1 ring-red-600/20">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <circle cx="12" cy="12" r="8.5" />
              <path d="M6 6l12 12" />
            </svg>
          </span>
          <h2 id={`${id}-judul`} className="mt-4 font-display text-xl font-bold text-kayu-950">{judul}</h2>
          <div id={`${id}-pesan`} className="mt-2 text-sm leading-relaxed text-stone-600">{pesan}</div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-outline" autoFocus onClick={() => dialog.current?.close()}>
              {labelTidak}
            </button>
            <button
              type="button"
              className="btn-danger"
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
