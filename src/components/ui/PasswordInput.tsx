"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

function kekuatan(pw: string): { skor: number; label: string; warna: string } {
  if (!pw) return { skor: 0, label: "", warna: "" };
  let skor = 0;
  if (pw.length >= 8) skor++;
  if (pw.length >= 12) skor++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) skor++;
  if (/\d/.test(pw)) skor++;
  if (/[^A-Za-z0-9]/.test(pw)) skor++;
  if (pw.length < 8) return { skor: 1, label: "Terlalu pendek (min. 8 karakter)", warna: "bg-red-500" };
  if (skor <= 2) return { skor: 2, label: "Lemah", warna: "bg-amber-500" };
  if (skor <= 3) return { skor: 3, label: "Cukup", warna: "bg-madu-500" };
  return { skor: 4, label: "Kuat", warna: "bg-green-600" };
}

/** Input password dengan tombol tampil/sembunyi dan (opsional) indikator kekuatan atau kecocokan. */
export function PasswordInput({
  id,
  name,
  autoComplete,
  minLength,
  meter = false,
  cocokDengan,
  onValue,
  autoFocus,
  wajib = true,
}: {
  id: string;
  name: string;
  autoComplete: string;
  minLength?: number;
  meter?: boolean;
  /** Nilai password pertama, untuk menampilkan "Password cocok / tidak sama". */
  cocokDengan?: string;
  onValue?: (v: string) => void;
  autoFocus?: boolean;
  wajib?: boolean;
}) {
  const [lihat, setLihat] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const cekCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState?.("CapsLock") ?? false);
  const [nilai, setNilai] = useState("");
  const ref = useRef<HTMLInputElement>(null);

  // Kosongkan juga saat formulir di-reset (mis. setelah password berhasil diganti).
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const reset = () => {
      setNilai("");
      onValue?.("");
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [onValue]);
  const k = kekuatan(nilai);
  const tidakCocok = cocokDengan !== undefined && nilai.length > 0 && nilai !== cocokDengan;

  return (
    <div>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          name={name}
          type={lihat ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          autoFocus={autoFocus}
          required={wajib}
          value={nilai}
          onChange={(e) => {
            setNilai(e.target.value);
            onValue?.(e.target.value);
          }}
          onKeyDown={cekCaps}
          onKeyUp={cekCaps}
          onBlur={() => setCapsLock(false)}
          aria-invalid={tidakCocok || undefined}
          aria-describedby={meter || cocokDengan !== undefined ? `${id}-info` : undefined}
          className="input pr-11"
        />
        <button
          type="button"
          // Fokus dan posisi kursor tetap di kolom password, jadi pengguna bisa langsung lanjut mengetik.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setLihat((v) => !v);
            const el = ref.current;
            if (el && document.activeElement !== el) {
              el.focus();
              const akhir = el.value.length;
              requestAnimationFrame(() => el.setSelectionRange(akhir, akhir));
            }
          }}
          aria-label={lihat ? "Sembunyikan password" : "Tampilkan password"}
          aria-controls={id}
          aria-pressed={lihat}
          title={lihat ? "Sembunyikan password" : "Tampilkan password"}
          className="tombol-mata absolute inset-y-1 right-1 flex w-10 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-kayu-50 hover:text-kayu-900 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-madu-500 active:scale-95"
        >
          <Icon key={lihat ? "tutup" : "buka"} name={lihat ? "mataTutup" : "mata"} className="ganti-mata h-5 w-5" />
        </button>
      </div>
      {capsLock && (
        <p role="status" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <span aria-hidden className="rounded border border-amber-300 bg-amber-50 px-1 text-[10px] leading-4">⇪</span>
          Caps Lock aktif. Password membedakan huruf besar dan kecil.
        </p>
      )}
      {meter && (
        <div id={`${id}-info`} aria-live="polite">
          <div className="mt-2 grid grid-cols-4 gap-1" aria-hidden>
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={`h-1.5 rounded-full ${i <= k.skor ? k.warna : "bg-kayu-100"}`} />
            ))}
          </div>
          <p className="hint">{k.label ? `Kekuatan password: ${k.label}` : "Minimal 8 karakter. Gabungkan huruf besar, kecil, dan angka."}</p>
        </div>
      )}
      {cocokDengan !== undefined && nilai.length > 0 && (
        <p id={`${id}-info`} className={`mt-1 text-xs ${tidakCocok ? "text-red-700" : "text-green-700"}`} aria-live="polite">
          {tidakCocok ? "Konfirmasi password belum sama." : "Password cocok."}
        </p>
      )}
    </div>
  );
}
