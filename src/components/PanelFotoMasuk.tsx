"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { FotoHero } from "@/lib/foto-hero";

/**
 * Panel foto di halaman masuk dan daftar: foto produk asli dari katalog dengan label harga gantung.
 * Pembeli bisa mengganti foto lewat gambar kecil di bawah. Tidak berganti sendiri, supaya mata tetap di formulir.
 */
export function PanelFotoMasuk({ foto, ringkas = false, children }: { foto: FotoHero[]; ringkas?: boolean; children?: ReactNode }) {
  const [aktif, setAktif] = useState(0);
  const kini = foto[aktif];
  if (!kini) return null;

  return (
    <div className={`panel-foto-masuk relative overflow-hidden bg-kayu-900 ${ringkas ? "h-32" : "h-full min-h-[30rem]"}`}>
      {foto.map((f, i) => (
        <Image
          key={f.slug}
          src={`/hero/${f.slug}.webp`}
          alt={i === aktif ? f.alt : ""}
          aria-hidden={i !== aktif || undefined}
          fill
          sizes={ringkas ? "100vw" : "(min-width: 1024px) 440px, 45vw"}
          quality={85}
          className={`object-cover transition-opacity duration-500 ${i === aktif ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      {/* Gelap di bawah agar teks terbaca di atas foto apa pun. */}
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-kayu-950 via-kayu-950/45 to-kayu-950/0" />

      <p key={kini.slug} className={`label-harga ayun-label pointer-events-none ${ringkas ? "scale-90" : ""}`} aria-hidden>
        <span className="block max-w-[11rem] truncate text-xs text-kayu-700">{kini.nama}</span>
        <span className="block font-display text-base font-semibold tabular-nums text-kayu-950">
          {kini.harga} <span className="text-xs font-normal text-kayu-700">per unit</span>
        </span>
      </p>

      {!ringkas && (
        <div className="absolute inset-x-0 bottom-0 p-8 lg:p-10">
          {children}
          {foto.length > 1 && (
            <div className="mt-7 flex items-center gap-2" role="group" aria-label="Pilih foto produk">
              {foto.map((f, i) => (
                <button
                  key={f.slug}
                  type="button"
                  onClick={() => setAktif(i)}
                  aria-pressed={i === aktif}
                  aria-label={`Tampilkan ${f.nama}`}
                  className={`relative h-11 w-11 overflow-hidden rounded-lg ring-1 transition-[transform,box-shadow,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-madu-300 ${
                    i === aktif ? "opacity-100 ring-2 ring-madu-300" : "opacity-60 ring-white/20 hover:opacity-100 active:scale-95"
                  }`}
                >
                  <Image src={`/hero/${f.slug}.webp`} alt="" fill sizes="44px" quality={60} className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
