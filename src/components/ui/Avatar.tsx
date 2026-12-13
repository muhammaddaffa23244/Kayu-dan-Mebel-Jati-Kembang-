"use client";

import { useState } from "react";
import { inisialNama } from "@/lib/profil";

/**
 * Foto profil bulat. Bila belum ada foto (daftar dengan email) atau foto gagal dimuat,
 * tampil inisial nama di atas warna kayu sebagai foto default.
 */
export function Avatar({ nama, src, className = "h-10 w-10 text-sm" }: { nama: string; src: string | null; className?: string }) {
  const [gagal, setGagal] = useState<string | null>(null);
  const tampilFoto = src && gagal !== src;
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-b from-kayu-700 to-kayu-900 font-display font-semibold text-madu-100 ${className}`}>
      {inisialNama(nama)}
      {tampilFoto && (
        // eslint-disable-next-line @next/next/no-img-element -- foto Google (domain luar) atau unggahan privat
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onError={() => setGagal(src)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </span>
  );
}
