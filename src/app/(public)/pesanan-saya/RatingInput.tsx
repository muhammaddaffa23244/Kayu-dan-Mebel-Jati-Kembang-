"use client";

import { useState } from "react";

const LABEL = ["", "Sangat kurang", "Kurang", "Cukup", "Baik", "Sangat baik"];
const WARNA = ["", "text-red-700", "text-orange-700", "text-amber-700", "text-kayu-800", "text-green-700"];

/** Pilihan rating 1–5 berbentuk bintang (tetap berupa radio button agar mudah diakses). */
export function RatingInput({ name = "rating" }: { name?: string }) {
  // Mulai tanpa pilihan agar rating benar-benar dipilih pelanggan (tidak otomatis bintang 5).
  const [nilai, setNilai] = useState(0);
  const [sorot, setSorot] = useState(0);
  const tampil = sorot || nilai;
  return (
    <fieldset>
      <legend className="label">Rating *</legend>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="flex" onMouseLeave={() => setSorot(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-1" onMouseEnter={() => setSorot(n)}>
              <input type="radio" name={name} value={n} checked={nilai === n} onChange={() => setNilai(n)} className="peer sr-only" />
              <span className="sr-only">{n} bintang</span>
              <svg
                viewBox="0 0 24 24"
                aria-hidden
                // key berubah saat dipilih agar animasi "meletup" diputar ulang pada bintang yang baru terisi.
                key={n <= nilai ? `isi-${nilai}` : "kosong"}
                className={`bintang-rating h-9 w-9 rounded-md peer-focus-visible:ring-2 peer-focus-visible:ring-madu-400 ${n <= tampil ? "fill-madu-500 text-madu-500" : "fill-kayu-100 text-kayu-200"} ${n <= nilai ? "bintang-letup" : ""}`}
                style={{ animationDelay: `${(n - 1) * 40}ms` }}
                stroke="currentColor"
                strokeWidth={1.5}
              >
                <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" />
              </svg>
            </label>
          ))}
        </div>
        <span aria-live="polite" className={`text-sm font-semibold ${tampil ? WARNA[tampil] : "font-normal text-stone-500"}`}>
          {tampil ? LABEL[tampil] : "Pilih jumlah bintang"}
        </span>
      </div>
    </fieldset>
  );
}

/** Kolom komentar ulasan dengan penghitung karakter. */
export function KomentarUlasan({ id, maks = 1000 }: { id: string; maks?: number }) {
  const [panjang, setPanjang] = useState(0);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="label">Komentar *</label>
        <span className={`text-xs tabular-nums ${panjang > maks * 0.9 ? "text-amber-700" : "text-stone-400"}`}>{panjang}/{maks}</span>
      </div>
      <textarea
        id={id}
        name="komentar"
        rows={3}
        minLength={3}
        maxLength={maks}
        required
        onChange={(e) => setPanjang(e.target.value.length)}
        placeholder="Ceritakan kualitas kayu, kerapian, dan kesesuaian ukurannya…"
        className="input"
      />
    </div>
  );
}
