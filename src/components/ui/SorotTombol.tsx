"use client";

import { useEffect } from "react";

const TOMBOL = ".gaya-silikon :is(.btn-primary, .btn-dark, .btn-accent, .btn-danger, .btn-outline, .btn-danger-halus, .btn-light, .chip, .kartu-sorot)";

/**
 * Cahaya interaktif pada tombol dan kartu sorot (lihat ".gaya-silikon ...::before" dan ".kartu-sorot" di globals.css):
 * mencatat posisi kursor/jari di atas tombol ke variabel CSS --kx/--ky.
 * Satu pendengar untuk seluruh halaman, posisi ditulis paling banyak sekali per frame.
 */
export function SorotTombol() {
  useEffect(() => {
    let antre = 0;
    let terakhir: { el: HTMLElement; x: number; y: number } | null = null;
    const tulis = () => {
      antre = 0;
      if (!terakhir) return;
      const { el, x, y } = terakhir;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--kx", `${x - r.left}px`);
      el.style.setProperty("--ky", `${y - r.top}px`);
    };
    const catat = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(TOMBOL) as HTMLElement | null;
      if (!el) return;
      terakhir = { el, x: e.clientX, y: e.clientY };
      if (!antre) antre = requestAnimationFrame(tulis);
    };
    document.addEventListener("pointermove", catat, { passive: true });
    document.addEventListener("pointerdown", catat, { passive: true });
    return () => {
      document.removeEventListener("pointermove", catat);
      document.removeEventListener("pointerdown", catat);
      if (antre) cancelAnimationFrame(antre);
    };
  }, []);
  return null;
}
