import type { ReactNode } from "react";
import { hariTanggal } from "@/lib/format";

/**
 * Pembuka dashboard panel: pita kayu gelap dengan tanggal hari ini, judul, satu kalimat inti, dan tombol utama.
 * Satu-satunya bagian gelap di dashboard, jadi mata langsung tahu apa yang perlu dikerjakan.
 */
export function PitaSapaan({
  judul,
  inti,
  keterangan,
  aksi,
}: {
  judul: string;
  /** Kalimat utama hari ini, mis. "2 pesanan perlu disiapkan." */
  inti: ReactNode;
  keterangan?: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <header className="pita-sapaan">
      <div className="relative min-w-0">
        <p className="text-sm text-kayu-200">{hariTanggal()}</p>
        <h1 className="mt-1 font-display text-3xl font-semibold leading-tight text-white sm:text-[2.1rem]">{judul}</h1>
        <p className="mt-3 max-w-xl text-[15px] text-madu-300">{inti}</p>
        {keterangan && <p className="mt-1 text-xs text-kayu-300">{keterangan}</p>}
      </div>
      {aksi && <div className="relative flex flex-wrap gap-2">{aksi}</div>}
    </header>
  );
}
