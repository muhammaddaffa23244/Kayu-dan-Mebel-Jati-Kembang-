"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export type TabBelanjaItem = {
  id: string;
  label: string;
  /** Isi singkat tab, mis. "Kursi, meja, rak". */
  keterangan: string;
  /** Kartu produk; dirender di server, jadi berpindah tab tidak perlu memuat apa pun lagi. */
  panel: ReactNode;
};

/**
 * Tab "belanja per ruangan" di beranda. Semua panel sudah ada di HTML (tetap terbaca Google),
 * yang tidak aktif disembunyikan. Pindah tab langsung terjadi tanpa memuat ulang; panel baru
 * masuk dengan pudar singkat. Keyboard: panah kiri/kanan, Home, End (pola tab WAI-ARIA).
 */
export function TabBelanja({ tabs, label }: { tabs: TabBelanjaItem[]; label: string }) {
  const [aktif, setAktif] = useState(0);
  const dasar = useId();
  const tombol = useRef<(HTMLButtonElement | null)[]>([]);

  const pindah = (i: number) => {
    setAktif(i);
    const el = tombol.current[i];
    el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
  const tekan = (e: KeyboardEvent, i: number) => {
    const n = tabs.length;
    const ke = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (ke < 0) return;
    e.preventDefault();
    pindah(ke);
  };

  return (
    <div>
      <div role="tablist" aria-label={label} className="baris-tab -mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tombol.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${dasar}-tab-${t.id}`}
            aria-selected={i === aktif}
            aria-controls={`${dasar}-panel-${t.id}`}
            tabIndex={i === aktif ? 0 : -1}
            onClick={() => setAktif(i)}
            onKeyDown={(e) => tekan(e, i)}
            className="tab-ruang"
          >
            <span className="block font-semibold">{t.label}</span>
            <span className="block text-xs">{t.keterangan}</span>
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${dasar}-panel-${t.id}`}
          aria-labelledby={`${dasar}-tab-${t.id}`}
          hidden={i !== aktif}
          className="panel-ruang mt-4"
        >
          {t.panel}
        </div>
      ))}
    </div>
  );
}
