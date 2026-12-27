"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Memastikan alamat ber-#bagian (mis. /tentang-kontak#tanya) berhenti tepat di bagian itu.
 *
 * Saat pindah halaman, kerangka "Memuat…" tampil lebih dulu, jadi bagian tujuan belum ada ketika
 * Next.js / browser mencoba menggulir. Akibatnya halaman tertinggal di posisi gulir halaman
 * sebelumnya (sering di tengah). Komponen ini menunggu bagian itu benar-benar muncul (paling lama
 * 4 detik), lalu menggulir ke sana sekali. Berlaku saat halaman dibuka langsung (WhatsApp, Google,
 * dimuat ulang) maupun saat pindah halaman lewat menu. Jarak dari menu atas diatur scroll-padding
 * pada <html>. Tautan #langkah-N diurus sendiri oleh tutorial cara order.
 */
export function GulirKeAnchor() {
  const pathname = usePathname();

  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || id.startsWith("langkah-")) return;
    let selesai = false;
    let pengamat: MutationObserver | null = null;

    const berhenti = () => {
      selesai = true;
      pengamat?.disconnect();
    };

    const coba = () => {
      if (selesai) return;
      const el = document.getElementById(id);
      if (!el || el.closest("[hidden]")) return;
      berhenti();
      // Tunggu satu frame agar tata letak selesai, lalu lompat tanpa animasi panjang.
      requestAnimationFrame(() => el.scrollIntoView({ block: "start", behavior: "instant" }));
    };

    // Bila pengguna sudah menggulir sendiri, jangan tarik halamannya.
    window.addEventListener("wheel", berhenti, { once: true, passive: true });
    window.addEventListener("touchmove", berhenti, { once: true, passive: true });
    window.addEventListener("keydown", berhenti, { once: true });

    coba();
    if (!selesai) {
      pengamat = new MutationObserver(coba);
      pengamat.observe(document.body, { childList: true, subtree: true });
    }
    const habis = window.setTimeout(berhenti, 4000);

    return () => {
      berhenti();
      window.clearTimeout(habis);
      window.removeEventListener("wheel", berhenti);
      window.removeEventListener("touchmove", berhenti);
      window.removeEventListener("keydown", berhenti);
    };
  }, [pathname]);

  return null;
}
