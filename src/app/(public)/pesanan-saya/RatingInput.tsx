"use client";

import { useState } from "react";

const LABEL = ["", "Sangat kurang", "Kurang", "Cukup", "Baik", "Sangat baik"];

/** Pilihan rating 1–5 berbentuk bintang (tetap berupa radio button agar mudah diakses). */
export function RatingInput({ name = "rating" }: { name?: string }) {
  // Mulai tanpa pilihan agar rating benar-benar dipilih pelanggan (tidak otomatis bintang 5).
  const [nilai, setNilai] = useState(0);
  const [sorot, setSorot] = useState(0);
  const tampil = sorot || nilai;
  return (
    <fieldset>
      <legend className="label">Rating *</legend>
      <div className="flex items-center gap-3">
        <div className="flex" onMouseLeave={() => setSorot(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-0.5" onMouseEnter={() => setSorot(n)}>
              <input type="radio" name={name} value={n} checked={nilai === n} onChange={() => setNilai(n)} className="peer sr-only" />
              <span className="sr-only">{n} bintang</span>
              <svg viewBox="0 0 24 24" aria-hidden className={`h-7 w-7 rounded peer-focus-visible:ring-2 peer-focus-visible:ring-madu-400 ${n <= tampil ? "fill-madu-500 text-madu-500" : "fill-kayu-100 text-kayu-200"}`} stroke="currentColor" strokeWidth={1.5}>
                <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
              </svg>
            </label>
          ))}
        </div>
        <span className="text-sm text-stone-600">{tampil ? LABEL[tampil] : "Pilih jumlah bintang"}</span>
      </div>
    </fieldset>
  );
}
