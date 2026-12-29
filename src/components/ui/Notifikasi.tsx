"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { kembalikanKeKeranjang } from "@/actions/keranjang";
import { bacaNotif, COOKIE_NOTIF, idNotif, type Nada, type Notif } from "@/lib/notif";

const EVENT = "jk:notif";
const MAKS_TAMPIL = 2;
const DURASI: Record<Nada, number> = { sukses: 4500, peringatan: 6500, bahaya: 7000 };

/** true di dalam <Notifikasi> (halaman pelanggan); dipakai ActionForm agar pesan sukses tidak dobel. */
const AdaNotifikasi = createContext(false);
export const useAdaNotifikasi = () => useContext(AdaNotifikasi);

/** Menampilkan notifikasi dari kode browser (mis. hasil <ActionForm>). Tanpa <Notifikasi> terpasang, tidak terjadi apa-apa. */
export function notif(n: Omit<Notif, "id"> & { id?: string }) {
  window.dispatchEvent(new CustomEvent<Notif>(EVENT, { detail: { id: n.id ?? idNotif(), ...n } }));
}

type Item = Notif & { kunci: string; keluar?: boolean; versi?: number; halaman?: string };

const SUDAH = "jk_notif_tampil";
function sudahTampil(id: string): boolean {
  try {
    const daftar: string[] = JSON.parse(sessionStorage.getItem(SUDAH) ?? "[]");
    if (daftar.includes(id)) return true;
    sessionStorage.setItem(SUDAH, JSON.stringify([...daftar.slice(-19), id]));
  } catch {
    /* sessionStorage tidak tersedia (mode privat lama): cukup tampilkan */
  }
  return false;
}

/**
 * Wadah notifikasi untuk halaman pelanggan.
 * `dariServer` = isi cookie notifikasi yang dititipkan server action sebelum redirect.
 * `posisi` = "atas" untuk panel admin agar kartu tidak menutupi tombol Simpan di bawah formulir.
 */
export function Notifikasi({
  dariServer,
  posisi = "bawah",
  children,
}: {
  dariServer?: string;
  posisi?: "bawah" | "atas";
  children: ReactNode;
}) {
  const [items, setItems] = useState<Item[]>([]);
  const [jeda, setJeda] = useState(false);
  const pathname = usePathname();
  const [halamanLalu, setHalamanLalu] = useState(pathname);
  // Pindah halaman: peringatan/galat milik halaman sebelumnya ditutup (mis. "Data pendaftaran belum lengkap"
  // tidak ikut tampil di halaman login setelah pendaftaran berhasil). Disesuaikan saat render, bukan di efek.
  if (halamanLalu !== pathname) {
    setHalamanLalu(pathname);
    setItems((s) => s.map((i) => (!i.keluar && i.nada !== "sukses" && i.halaman && i.halaman !== pathname ? { ...i, keluar: true } : i)));
  }
  // Kartu yang sedang keluar dibuang dari daftar setelah animasinya selesai.
  useEffect(() => {
    if (!items.some((i) => i.keluar)) return;
    const id = window.setTimeout(() => setItems((x) => x.filter((i) => !i.keluar)), 360);
    return () => window.clearTimeout(id);
  }, [items]);

  const tutup = useCallback((kunci: string) => {
    setItems((s) => s.map((i) => (i.kunci === kunci ? { ...i, keluar: true } : i)));
    window.setTimeout(() => setItems((s) => s.filter((i) => i.kunci !== kunci)), 340);
  }, []);

  const tampilkan = useCallback(
    (n: Notif) => {
      setItems((s) => {
        const kunci = `${n.id}-${idNotif()}`;
        // Grup sama: ganti isi kartu lama di tempat (tidak menumpuk).
        const lama = n.grup ? s.find((i) => i.grup === n.grup && !i.keluar) : undefined;
        // Kartu tetap di tempatnya; hanya isi, ikon, dan bilah waktu yang diulang.
        if (lama) return s.map((i) => (i === lama ? { ...n, kunci: lama.kunci, versi: (lama.versi ?? 0) + 1 } : i));
        // Kabar sukses baru menggantikan kabar sukses sebelumnya: yang relevan hanya langkah terakhir
        // (mis. "Pembayaran berhasil" tidak perlu ditemani "Pesanan dibuat" dan "QRIS dipilih").
        const usang = n.nada === "sukses" ? s.filter((i) => !i.keluar && i.nada === "sukses").map((i) => i.kunci) : [];
        const aktif = s.filter((i) => !i.keluar && !usang.includes(i.kunci));
        const kelebihan = [...usang, ...(aktif.length >= MAKS_TAMPIL ? aktif.slice(0, aktif.length - MAKS_TAMPIL + 1).map((i) => i.kunci) : [])];
        kelebihan.forEach((k) => window.setTimeout(() => setItems((x) => x.filter((i) => i.kunci !== k)), 340));
        return [...s.map((i) => (kelebihan.includes(i.kunci) ? { ...i, keluar: true } : i)), { ...n, kunci, halaman: pathname }];
      });
    },
    [pathname],
  );

  // Notifikasi dari browser (ActionForm, dll.)
  useEffect(() => {
    const dengar = (e: Event) => tampilkan((e as CustomEvent<Notif>).detail);
    window.addEventListener(EVENT, dengar);
    return () => window.removeEventListener(EVENT, dengar);
  }, [tampilkan]);

  // Notifikasi titipan server: tampil sekali, lalu cookie dihapus.
  useEffect(() => {
    const n = bacaNotif(dariServer);
    if (!n) return;
    document.cookie = `${COOKIE_NOTIF}=; Max-Age=0; path=/; SameSite=Lax`;
    // Lewat saluran event yang sama (pendengar dipasang pada efek di atas).
    if (!sudahTampil(n.id)) notif(n);
  }, [dariServer]);

  // Hitung mundur berhenti saat tab tidak terlihat.
  useEffect(() => {
    const ubah = () => setJeda(document.hidden);
    document.addEventListener("visibilitychange", ubah);
    return () => document.removeEventListener("visibilitychange", ubah);
  }, []);

  // Wadah notifikasi berada di "lapisan teratas" browser (popover) supaya tetap terlihat di atas popup
  // (detail pesanan, lihat cepat produk). Setiap kabar baru menaikkannya lagi ke atas popup yang sedang terbuka.
  const wadah = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = wadah.current;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    } catch {
      // Browser lama: wadah tetap tampil sebagai elemen biasa (fixed, z-70).
    }
  }, [items.length]);

  return (
    <AdaNotifikasi.Provider value={true}>
      {children}
      <section
        ref={wadah}
        popover="manual"
        aria-label="Notifikasi"
        aria-live="polite"
        data-jeda={jeda || undefined}
        data-posisi={posisi}
        className={`wadah-notif pointer-events-none fixed inset-x-0 z-[70] m-0 flex h-auto w-auto flex-col items-center overflow-visible border-0 bg-transparent px-3 py-0 sm:inset-x-auto sm:right-5 sm:items-end sm:px-0 ${
          posisi === "atas" ? "top-16 bottom-auto sm:top-[4.5rem]" : "top-auto bottom-0 sm:bottom-5"
        }`}
      >
        {items.map((i) => (
          <KartuNotif key={i.kunci} item={i} tutup={tutup} />
        ))}
      </section>
    </AdaNotifikasi.Provider>
  );
}

const WARNA: Record<Nada, { kartu: string; ikon: string; bilah: string; judul: string }> = {
  sukses: { kartu: "ring-green-600/15", ikon: "bg-green-100 text-green-700 ring-green-600/20", bilah: "bg-green-500", judul: "text-green-900" },
  peringatan: { kartu: "ring-amber-500/20", ikon: "bg-amber-100 text-amber-700 ring-amber-500/25", bilah: "bg-amber-400", judul: "text-amber-950" },
  bahaya: { kartu: "ring-red-600/15", ikon: "bg-red-100 text-red-700 ring-red-600/20", bilah: "bg-red-500", judul: "text-red-900" },
};

function IkonNotif({ nada, ikon }: { nada: Nada; ikon?: Notif["ikon"] }) {
  const umum = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (nada === "sukses") {
    return (
      <svg {...umum} className="h-5 w-5">
        <path className="notif-centang" d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    );
  }
  if (nada === "peringatan") {
    return (
      <svg {...umum} className="notif-goyang h-5 w-5">
        <path d="M12 4.2 2.9 19.5h18.2L12 4.2z" />
        <path d="M12 10v4.2M12 17.2h.01" />
      </svg>
    );
  }
  return (
    <svg {...umum} className="notif-guncang h-5 w-5">
      {ikon === "hapus" ? (
        <path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 12a2 2 0 0 0 2 1.8h7a2 2 0 0 0 2-1.8l1-12M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" />
      ) : ikon === "batal" ? (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M6 6l12 12" />
        </>
      ) : (
        <path d="M7 7l10 10M17 7 7 17" />
      )}
    </svg>
  );
}

function KartuNotif({ item, tutup }: { item: Item; tutup: (kunci: string) => void }) {
  const w = WARNA[item.nada];
  const kartu = useRef<HTMLDivElement>(null);
  const geser = useRef<{ x: number; id: number } | null>(null);
  const [memproses, mulai] = useTransition();

  // Geser ke samping untuk menutup (HP & layar sentuh).
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,button")) return;
    geser.current = { x: e.clientX, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = geser.current;
    const el = kartu.current;
    if (!g || !el || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (Math.abs(dx) > 6 && !el.hasPointerCapture?.(e.pointerId)) {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer sudah dilepas browser; geser tetap jalan tanpa capture */
      }
    }
    el.style.transition = "none";
    el.style.transform = `translateX(${dx}px)`;
    el.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 260));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = geser.current;
    const el = kartu.current;
    geser.current = null;
    if (!g || !el) return;
    const dx = e.clientX - g.x;
    el.style.transition = "transform .28s cubic-bezier(.16,1,.3,1), opacity .28s ease";
    if (Math.abs(dx) > 80) {
      el.style.transform = `translateX(${dx > 0 ? 120 : -120}%)`;
      el.style.opacity = "0";
      tutup(item.kunci);
    } else {
      el.style.transform = "";
      el.style.opacity = "";
    }
  };

  const aksi = item.aksi;
  return (
    <div className="notif-bungkus w-full sm:w-auto" data-keluar={item.keluar || undefined}>
      <div className="min-h-0 overflow-hidden px-1 pb-3 pt-1 sm:px-2">
        <div
          ref={kartu}
          role={item.nada === "bahaya" ? "alert" : "status"}
          data-nada={item.nada}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`notif pointer-events-auto relative mx-auto w-full max-w-[26rem] overflow-hidden rounded-2xl bg-white/97 shadow-[0_18px_40px_-16px_rgb(43_29_18/0.45),0_2px_6px_rgb(43_29_18/0.08)] ring-1 sm:w-[24rem] ${w.kartu}`}
        >
          <div className="flex items-start gap-3 py-3.5 pl-3.5 pr-11">
            <span key={item.versi ?? 0} className={`notif-ikon flex h-9 w-9 shrink-0 items-center justify-center rounded-full ring-1 ${w.ikon}`}>
              <IkonNotif nada={item.nada} ikon={item.ikon} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className={`text-[0.95rem] font-bold leading-snug ${w.judul}`}>{item.judul}</p>
              {item.pesan && <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{item.pesan}</p>}
              {aksi && (
                <div className="mt-2">
                  {"href" in aksi ? (
                    <Link href={aksi.href} onClick={() => tutup(item.kunci)} className="text-sm font-semibold text-kayu-800 underline decoration-kayu-300 underline-offset-4 hover:decoration-kayu-700">
                      {aksi.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={memproses}
                      onClick={() =>
                        mulai(async () => {
                          await kembalikanKeKeranjang(aksi.urungkan.id_produk, aksi.urungkan.jumlah);
                          tutup(item.kunci);
                        })
                      }
                      className="rounded-full bg-kayu-900 px-3 py-1 text-xs font-semibold text-kayu-50 transition hover:bg-kayu-800 disabled:opacity-60"
                    >
                      {memproses ? "Mengembalikan…" : aksi.label}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => tutup(item.kunci)}
            aria-label="Tutup notifikasi"
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
          {!item.keluar && (
            <span
              key={item.versi ?? 0}
              aria-hidden
              className={`notif-progres absolute inset-x-0 bottom-0 h-[3px] ${w.bilah}`}
              style={{ animationDuration: `${DURASI[item.nada]}ms` }}
              onAnimationEnd={() => tutup(item.kunci)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
