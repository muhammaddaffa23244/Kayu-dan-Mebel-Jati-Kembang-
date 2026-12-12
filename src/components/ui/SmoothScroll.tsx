"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Guliran halus (Lenis) untuk roda mouse di Windows/PC yang biasanya bergerak "patah-patah".
 * - Layar sentuh (Android, iPhone, iPad) tetap memakai guliran bawaan perangkat (syncTouch: false),
 *   karena guliran bawaan di sana sudah paling halus dan alami.
 * - Tetap aktif walau "Animation effects" Windows dimatikan (respectReducedMotion: false): guliran hanya
 *   mengikuti gerakan roda mouse pengguna, bukan animasi yang berjalan sendiri.
 * - Elemen yang punya guliran sendiri (menu, daftar saran, tabel) tetap bisa digulir (allowNestedScroll).
 * - Tautan #anchor (mis. "Cara belanja") ikut meluncur halus dan berhenti di bawah navbar.
 */
export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.11,
      wheelMultiplier: 1,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      anchors: { offset: -88 },
      respectReducedMotion: false,
    });
    return () => lenis.destroy();
  }, []);
  return null;
}
