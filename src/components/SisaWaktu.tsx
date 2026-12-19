"use client";

import { useEffect, useState } from "react";

function teks(batas: number, kini: number): string {
  const detik = Math.max(0, Math.floor((batas - kini) / 1000));
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor((detik % 3600) / 60);
  if (detik === 0) return "habis";
  if (jam > 0) return `${jam} jam ${menit} menit`;
  if (menit > 0) return `${menit} menit ${detik % 60} detik`;
  return `${detik} detik`;
}

/**
 * Sisa waktu bayar yang berjalan sendiri. Diperbarui tiap detik hanya saat sisa < 1 jam;
 * di luar itu tiap 30 detik, jadi tidak membebani HP.
 */
export function SisaWaktu({ batas, awal }: { batas: string; awal: string }) {
  const t = new Date(batas).getTime();
  // Teks pertama memakai waktu server agar hasil render server & browser sama (tanpa hydration mismatch).
  const [kini, setKini] = useState(() => new Date(awal).getTime());
  useEffect(() => {
    let id = 0;
    const jalan = () => {
      const n = Date.now();
      setKini(n);
      id = window.setTimeout(jalan, t - n < 3_600_000 ? 1000 : 30_000);
    };
    id = window.setTimeout(jalan, 1000);
    return () => window.clearTimeout(id);
  }, [t]);
  return <span className="tabular-nums">{teks(t, kini)}</span>;
}
