"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Icon, type IconName } from "@/components/ui/Icon";
import type { MenuPanel } from "./PanelNav";

/* Halaman daftar di panel yang menerima kata kunci ?q= (pencarian langsung dari kotak ini). */
const BISA_DICARI: Record<string, string> = {
  "/admin/pesanan": "kode pesanan atau nama pelanggan",
  "/admin/produk": "nama produk",
  "/admin/ulasan": "ulasan",
  "/admin/kategori": "kategori",
  "/admin/seo": "konten SEO",
  "/superadmin/pelanggan": "nama atau email pelanggan",
  "/superadmin/karyawan": "nama atau email admin",
};

/* Tindakan cepat yang sering dipakai, tampil bila menunya ada di panel ini. */
const TINDAKAN: { syarat: string; href: string; label: string; ikon: IconName }[] = [
  { syarat: "/admin/produk", href: "/admin/produk/tambah", label: "Tambah produk baru", ikon: "paket" },
  { syarat: "/superadmin/laporan", href: "/superadmin/laporan", label: "Unduh laporan penjualan", ikon: "grafik" },
];

type Hasil = { id: string; label: string; ket?: string; href: string; ikon: IconName };

/**
 * Pencarian cepat panel (Ctrl+K atau "/"): ketik nama menu untuk pindah halaman, atau ketik kata kunci
 * lalu pilih "Cari … di Pesanan/Produk" untuk langsung membuka daftar yang sudah tersaring.
 * Memakai <dialog> bawaan browser (fokus terkunci, Esc menutup). Panah atas/bawah memilih, Enter membuka.
 */
export function CariCepat({ menu, akunHref }: { menu: MenuPanel[]; akunHref: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [kata, setKata] = useState("");
  const [pilih, setPilih] = useState(0);
  const idDaftar = useId();

  const buka = () => {
    setKata("");
    setPilih(0);
    dialog.current?.showModal();
    requestAnimationFrame(() => input.current?.focus());
  };

  // Pintasan keyboard global: Ctrl/Cmd+K di mana saja, "/" bila tidak sedang mengetik.
  useEffect(() => {
    const tekan = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const mengetik = !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else buka();
      } else if (e.key === "/" && !mengetik && !dialog.current?.open) {
        e.preventDefault();
        buka();
      }
    };
    window.addEventListener("keydown", tekan);
    return () => window.removeEventListener("keydown", tekan);
  }, []);

  const hasil = useMemo<Hasil[]>(() => {
    const q = kata.trim();
    const kecil = q.toLowerCase();
    const semuaMenu = [...menu, { href: akunHref, label: "Akun saya", ikon: "user" as IconName }];
    const daftar: Hasil[] = [];
    if (q) {
      // Urutan mengikuti BISA_DICARI (pesanan & produk dulu, paling sering dicari).
      for (const [href, ket] of Object.entries(BISA_DICARI)) {
        const m = menu.find((x) => x.href === href);
        if (m) daftar.push({ id: `cari${m.href}`, label: `Cari “${q}” di ${m.label}`, ket: `Menyaring ${ket}`, href: `${m.href}?q=${encodeURIComponent(q)}`, ikon: "cari" });
      }
    }
    for (const t of TINDAKAN) {
      if (menu.some((m) => m.href === t.syarat) && (!q || t.label.toLowerCase().includes(kecil)))
        daftar.push({ id: `aksi${t.href}`, label: t.label, ket: "Tindakan cepat", href: t.href, ikon: t.ikon });
    }
    for (const m of semuaMenu) {
      if (!q || m.label.toLowerCase().includes(kecil) || (m.grup ?? "").toLowerCase().includes(kecil))
        daftar.push({ id: `menu${m.href}`, label: m.label, ket: m.grup ? `Menu ${m.grup.toLowerCase()}` : "Menu", href: m.href, ikon: m.ikon ?? "panah" });
    }
    // Bila nama menu cocok, tampilkan menu itu dulu; pencarian kata kunci setelahnya.
    return q ? [...daftar.filter((h) => h.id.startsWith("menu")), ...daftar.filter((h) => !h.id.startsWith("menu"))] : daftar;
  }, [kata, menu, akunHref]);

  const aktif = Math.min(pilih, Math.max(hasil.length - 1, 0));

  const pergi = (h: Hasil | undefined) => {
    if (!h) return;
    dialog.current?.close();
    router.push(h.href);
  };

  const tekanInput = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setPilih((aktif + 1) % Math.max(hasil.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setPilih((aktif - 1 + hasil.length) % Math.max(hasil.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pergi(hasil[aktif]);
    }
  };

  // Jaga item terpilih tetap terlihat saat bergeser dengan panah.
  useEffect(() => {
    document.getElementById(`${idDaftar}-${aktif}`)?.scrollIntoView({ block: "nearest" });
  }, [aktif, idDaftar]);

  return (
    <>
      <button type="button" onClick={buka} className="tombol-cari-cepat" aria-haspopup="dialog" aria-keyshortcuts="Control+K">
        <Icon name="cari" className="h-4 w-4 shrink-0" aria-hidden />
        <span className="hidden md:inline">Cari menu atau data</span>
        <kbd className="hidden md:inline">Ctrl K</kbd>
        <span className="sr-only md:hidden">Cari cepat</span>
      </button>
      <dialog
        ref={dialog}
        aria-label="Cari cepat"
        className="dialog-cari"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
      >
        <div className="flex items-center gap-3 border-b border-kayu-100 px-4">
          <Icon name="cari" className="h-5 w-5 shrink-0 text-kayu-500" aria-hidden />
          <input
            ref={input}
            value={kata}
            onChange={(e) => {
              setKata(e.target.value);
              setPilih(0);
            }}
            onKeyDown={tekanInput}
            placeholder="Ketik nama menu, kode pesanan, atau nama produk"
            aria-label="Kata kunci"
            role="combobox"
            aria-expanded="true"
            aria-controls={idDaftar}
            aria-activedescendant={hasil.length ? `${idDaftar}-${aktif}` : undefined}
            autoComplete="off"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-kayu-950 outline-none placeholder:text-stone-400"
          />
          <kbd className="kbd-esc">Esc</kbd>
        </div>
        <ul id={idDaftar} role="listbox" aria-label="Hasil" className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
          {hasil.length === 0 && <li className="px-3 py-6 text-center text-sm text-stone-500">Tidak ada menu dengan nama itu.</li>}
          {hasil.map((h, i) => (
            <li
              key={h.id}
              id={`${idDaftar}-${i}`}
              role="option"
              aria-selected={i === aktif}
              onMouseMove={() => i !== aktif && setPilih(i)}
              onClick={() => pergi(h)}
              className="hasil-cari"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-kayu-50 text-kayu-700">
                <Icon name={h.ikon} className="h-4 w-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-kayu-950">{h.label}</span>
                {h.ket && <span className="block truncate text-xs text-stone-500">{h.ket}</span>}
              </span>
              <Icon name="panah" className="h-4 w-4 shrink-0 text-kayu-400 opacity-0 transition-opacity" aria-hidden />
            </li>
          ))}
        </ul>
        <p className="border-t border-kayu-100 px-4 py-2.5 text-xs text-stone-500">
          <kbd className="kbd-kecil">↑</kbd> <kbd className="kbd-kecil">↓</kbd> pilih, <kbd className="kbd-kecil">Enter</kbd> buka
        </p>
      </dialog>
    </>
  );
}
