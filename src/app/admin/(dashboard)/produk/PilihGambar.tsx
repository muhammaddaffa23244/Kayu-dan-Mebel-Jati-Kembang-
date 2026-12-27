"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FieldError } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";

const TIPE = ["image/jpeg", "image/png", "image/webp"];
const MAKS = 2 * 1024 * 1024;

/**
 * Pilih gambar produk dengan pratinjau langsung. Jenis dan ukuran file diperiksa di browser
 * sebelum dikirim (server tetap memeriksa ulang di saveUpload).
 */
export function PilihGambar({
  awal,
  adaGambar,
  name = "gambar",
  label,
  kelasPratinjau = "aspect-[4/3] w-full object-cover",
}: {
  awal: ReactNode;
  adaGambar: boolean;
  /** Nama field formulir (mis. "logo" di Pengaturan website). */
  name?: string;
  label?: string;
  kelasPratinjau?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [pratinjau, setPratinjau] = useState<{ url: string; nama: string; ukuran: string } | null>(null);
  const [galat, setGalat] = useState("");

  useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau.url);
  }, [pratinjau]);

  const batal = () => {
    if (ref.current) ref.current.value = "";
    setPratinjau(null);
  };

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl">
        {pratinjau ? (
          // eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:) sebelum diunggah
          <img src={pratinjau.url} alt="Pratinjau gambar baru" className={kelasPratinjau} />
        ) : (
          awal
        )}
        {pratinjau && (
          <span className="absolute left-2 top-2 rounded-full bg-madu-400 px-2.5 py-0.5 text-xs font-semibold text-kayu-950 shadow">
            Gambar baru
          </span>
        )}
      </div>
      {pratinjau && (
        <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
          <span className="min-w-0 truncate">{pratinjau.nama} • {pratinjau.ukuran}</span>
          <button type="button" onClick={batal} className="shrink-0 font-semibold text-kayu-800 hover:underline">
            Batalkan pilihan
          </button>
        </div>
      )}
      <div>
        <label htmlFor={name} className="label">{label ?? (adaGambar ? "Ganti gambar" : "Pilih / unggah gambar")}</label>
        <input
          ref={ref}
          id={name}
          name={name}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={galat ? true : undefined}
          onChange={(e) => {
            const f = e.target.files?.[0];
            setGalat("");
            if (!f) return setPratinjau(null);
            if (!TIPE.includes(f.type)) {
              setGalat("Format harus JPG, PNG, atau WEBP.");
              return batal();
            }
            if (f.size > MAKS) {
              setGalat(`Ukuran file ${(f.size / 1024 / 1024).toFixed(1)} MB, maksimal 2 MB. Kecilkan gambar terlebih dahulu.`);
              return batal();
            }
            setPratinjau({ url: URL.createObjectURL(f), nama: f.name, ukuran: `${Math.max(1, Math.round(f.size / 1024))} KB` });
          }}
          className="input file:mr-3 file:rounded-full file:border-0 file:bg-kayu-100 file:px-3 file:py-1 file:text-sm file:font-semibold file:text-kayu-800"
        />
        {galat && (
          <p role="alert" className="mt-1 flex items-start gap-1 text-xs font-medium text-red-700">
            <Icon name="peringatan" className="mt-px h-3.5 w-3.5 shrink-0" /> {galat}
          </p>
        )}
        <FieldError name={name} />
        <p className="hint">JPG, PNG, atau WEBP, maks. 2 MB.{adaGambar ? " Kosongkan bila tidak diganti." : ""}</p>
      </div>
    </div>
  );
}
