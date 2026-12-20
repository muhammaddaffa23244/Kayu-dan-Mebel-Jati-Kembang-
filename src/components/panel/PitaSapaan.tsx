import type { ReactNode } from "react";

/** "Selamat pagi/siang/sore/malam" menurut jam WIB. */
export function sapaanWaktu(now = new Date()): string {
  const jam = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(now));
  if (jam < 11) return "Selamat pagi";
  if (jam < 15) return "Selamat siang";
  if (jam < 19) return "Selamat sore";
  return "Selamat malam";
}

/**
 * Pembuka dashboard panel: pita kayu gelap dengan sapaan, judul, satu kalimat inti hari ini, dan tombol utama.
 * Satu-satunya bagian gelap di dashboard, jadi mata langsung tahu apa yang perlu dikerjakan.
 */
export function PitaSapaan({
  nama,
  judul,
  inti,
  keterangan,
  aksi,
}: {
  nama: string;
  judul: string;
  /** Kalimat utama hari ini, mis. "2 pesanan perlu disiapkan." */
  inti: ReactNode;
  keterangan?: ReactNode;
  aksi?: ReactNode;
}) {
  return (
    <header className="pita-sapaan">
      <div className="relative min-w-0">
        <p className="text-sm text-kayu-200">
          {sapaanWaktu()}, {nama.split(" ")[0]}
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold leading-tight text-white sm:text-[2.1rem]">{judul}</h1>
        <p className="mt-3 max-w-xl text-[15px] text-madu-300">{inti}</p>
        {keterangan && <p className="mt-1 text-xs text-kayu-300">{keterangan}</p>}
      </div>
      {aksi && <div className="relative flex flex-wrap gap-2">{aksi}</div>}
    </header>
  );
}
