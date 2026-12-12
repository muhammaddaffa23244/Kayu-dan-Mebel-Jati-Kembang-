"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/**
 * Guliran halus (Lenis) untuk roda mouse di Windows/PC yang biasanya bergerak "patah-patah".
 * - Touchpad MacBook & Windows Precision tetap terasa alami: Lenis hanya menghaluskan, tidak menambah inersia.
 * - Layar sentuh (Android, iPhone, iPad) tetap memakai guliran bawaan perangkat (syncTouch: false),
 *   karena guliran bawaan di sana sudah paling halus dan alami.
 * - Tetap aktif walau "Animation effects" Windows dimatikan (respectReducedMotion: false): guliran hanya
 *   mengikuti gerakan roda mouse pengguna, bukan animasi yang berjalan sendiri.
 * - Elemen yang punya guliran sendiri (menu, daftar saran, tabel, dialog) tetap bisa digulir (allowNestedScroll).
 * - Tautan #anchor (mis. "Cara belanja") ikut meluncur halus dan berhenti di bawah navbar.
 * - Saat pindah halaman atau mengirim form, sisa luncuran dihentikan agar halaman baru tidak "terseret".
 */
export function SmoothScroll() {
  const lenis = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    const l = new Lenis({
      autoRaf: true,
      lerp: 0.11,
      wheelMultiplier: 1,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      anchors: { offset: -88 },
      respectReducedMotion: false,
    });
    lenis.current = l;
    // Form dikirim (mis. tambah ke keranjang) → hentikan luncuran sebelum halaman berganti.
    const henti = () => {
      l.stop();
      l.start();
    };
    document.addEventListener("submit", henti, true);
    return () => {
      document.removeEventListener("submit", henti, true);
      l.destroy();
      lenis.current = null;
    };
  }, []);

  // Halaman baru: samakan posisi Lenis dengan posisi gulir yang diatur Next.js (atas halaman / #anchor).
  useEffect(() => {
    const l = lenis.current;
    if (!l) return;
    const id = requestAnimationFrame(() => {
      l.stop();
      l.start();
      l.resize();
    });
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
