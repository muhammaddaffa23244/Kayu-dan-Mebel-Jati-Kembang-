"use client";

import { useRef, useState, type ReactNode } from "react";
import { SubmitButton, useHasilForm } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";

const KOLOM_LANGKAH_1 = ["nama", "email", "no_hp"];

/**
 * Formulir daftar dibagi dua langkah supaya kotaknya setinggi login staf:
 * 1. data diri, 2. alamat dan password. Keduanya tetap satu <form>, jadi semua isian terkirim bersama.
 * Bila server menolak kolom di langkah 1, formulir kembali ke langkah 1 dan kursor ke kolom itu.
 */
export function LangkahDaftar({ google, langkah1, langkah2 }: { google: ReactNode; langkah1: ReactNode; langkah2: ReactNode }) {
  const [langkah, setLangkah] = useState<1 | 2>(1);
  const wadah1 = useRef<HTMLDivElement>(null);
  const hasil = useHasilForm();

  // Galat dari server: tampilkan langkah yang berisi kolom yang salah. Diatur saat render (bukan di effect),
  // sehingga ActionForm langsung bisa mengarahkan kursor ke kolom itu.
  const [hasilLama, setHasilLama] = useState(hasil);
  if (hasil !== hasilLama) {
    setHasilLama(hasil);
    const kolom = hasil?.error ? hasil.field : undefined;
    if (kolom) setLangkah(KOLOM_LANGKAH_1.includes(kolom) ? 1 : 2);
  }

  const lanjut = () => {
    const isian = wadah1.current?.querySelectorAll<HTMLInputElement>("input:not([type=hidden])") ?? [];
    for (const el of isian) {
      if (!el.checkValidity()) {
        el.reportValidity();
        el.focus();
        return;
      }
    }
    setLangkah(2);
    requestAnimationFrame(() => document.getElementById("alamat")?.focus());
  };

  // @container: kolom berdampingan hanya bila kotak formulirnya cukup lebar (laptop), bukan berdasarkan lebar layar.
  return (
    <div className="@container">
      <p className="mb-4 flex items-center gap-3 text-sm text-stone-600" aria-live="polite">
        <span className="flex gap-1" aria-hidden>
          <span className="h-1.5 w-6 rounded-full bg-kayu-800" />
          <span className={`h-1.5 w-6 rounded-full transition-colors duration-300 ${langkah === 2 ? "bg-kayu-800" : "bg-kayu-100"}`} />
        </span>
        Langkah {langkah} dari 2: {langkah === 1 ? "data diri" : "alamat dan password"}
      </p>

      <div
        ref={wadah1}
        hidden={langkah !== 1}
        className="langkah-masuk"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") {
            e.preventDefault();
            lanjut();
          }
        }}
      >
        {google}
        <div className="grid gap-4 @sm:grid-cols-2">{langkah1}</div>
        <button type="button" onClick={lanjut} className="btn-dark btn-lg mt-6 w-full">
          Lanjut ke alamat
          <Icon name="panah" className="h-4.5 w-4.5" />
        </button>
      </div>

      <div hidden={langkah !== 2} className="langkah-masuk">
        <div className="grid gap-4 @sm:grid-cols-2">{langkah2}</div>
        <div className="mt-6 grid grid-cols-[auto_1fr] gap-3">
          <button type="button" onClick={() => setLangkah(1)} className="btn-outline btn-lg px-5" aria-label="Kembali ke data diri">
            <Icon name="panah" className="h-4.5 w-4.5 rotate-180" />
            Kembali
          </button>
          <SubmitButton className="btn-dark btn-lg w-full" pendingText="Membuat akun…">
            Buat akun
          </SubmitButton>
        </div>
      </div>
    </div>
  );
}
