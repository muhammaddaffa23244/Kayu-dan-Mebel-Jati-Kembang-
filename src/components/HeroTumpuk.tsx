"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { LihatCepat, type DataLihatCepat } from "@/components/LihatCepat";
import { Icon } from "@/components/ui/Icon";
import { formatRupiah } from "@/lib/format";

/**
 * Hero beranda: tumpukan foto produk seperti papan kayu yang disandarkan.
 * Foto depan tajam dan bisa dibuka (pop-up detail); foto di belakangnya mengintip miring.
 * Geser (sentuh/seret), tombol panah, tombol keyboard ←/→, atau klik foto belakang membawa model berikutnya ke depan.
 * Tidak bergerak sendiri. Hanya transform & opacity yang dianimasikan, jadi ringan di HP.
 */
export function HeroTumpuk({ produk, foto }: { produk: DataLihatCepat[]; foto: ReactNode[] }) {
  const [aktif, setAktif] = useState(0);
  const n = produk.length;
  const awalGeser = useRef<number | null>(null);
  const ke = (i: number) => setAktif(((i % n) + n) % n);
  const kini = produk[aktif];

  const mulai = (e: PointerEvent<HTMLDivElement>) => {
    awalGeser.current = e.clientX;
  };
  const selesai = (e: PointerEvent<HTMLDivElement>) => {
    if (awalGeser.current === null) return;
    const dx = e.clientX - awalGeser.current;
    awalGeser.current = null;
    if (Math.abs(dx) > 40) ke(aktif + (dx < 0 ? 1 : -1));
  };
  const tombol = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      ke(aktif + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      ke(aktif - 1);
    }
  };

  return (
    <div
      className="tumpuk"
      role="group"
      aria-roledescription="galeri"
      aria-label="Model dari tiap kategori"
      onKeyDown={tombol}
    >
      <div className="tumpuk-panggung" onPointerDown={mulai} onPointerUp={selesai} onPointerCancel={() => (awalGeser.current = null)}>
        {produk.map((p, i) => {
          const pos = (i - aktif + n) % n;
          const depan = pos === 0;
          return (
            <div
              key={p.id_produk}
              className="tumpuk-kartu"
              data-pos={Math.min(pos, 3)}
              aria-hidden={!depan}
              style={{ zIndex: n - pos }}
            >
              {depan ? (
                <LihatCepat className="block h-full w-full" produk={p}>
                  {foto[i]}
                </LihatCepat>
              ) : (
                <>
                  {foto[i]}
                  <button type="button" tabIndex={-1} className="absolute inset-0" onClick={() => ke(i)}>
                    <span className="sr-only">Tampilkan {p.nama_produk}</span>
                  </button>
                </>
              )}
            </div>
          );
        })}

        <p key={kini.id_produk} className="label-harga tumpuk-harga pointer-events-none" aria-hidden>
          <span className="font-display text-xl leading-none tabular-nums text-kayu-950 sm:text-2xl">{formatRupiah(kini.harga)}</span>
          <span className="mt-1 block text-[11px] text-kayu-700">per unit</span>
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <p aria-live="polite" className="min-w-0 text-sm">
          <span className="block truncate font-semibold text-white">{kini.nama_produk}</span>
          <span className="text-kayu-300">{kini.nama_kategori} • {aktif + 1} dari {n}</span>
        </p>
        {n > 1 && (
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => ke(aktif - 1)} className="tumpuk-tombol" aria-label="Model sebelumnya">
              <Icon name="panah" className="h-5 w-5 rotate-180" />
            </button>
            <button type="button" onClick={() => ke(aktif + 1)} className="tumpuk-tombol" aria-label="Model berikutnya">
              <Icon name="panah" className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
