"use client";

import type { ReactNode } from "react";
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
