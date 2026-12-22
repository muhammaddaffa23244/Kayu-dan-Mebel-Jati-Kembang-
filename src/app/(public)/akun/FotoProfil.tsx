"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { hapusFotoProfil, ubahFotoProfil } from "@/actions/auth";
import { ActionForm, SubmitButton, useHasilForm } from "@/components/ui/ActionForm";
import { Avatar } from "@/components/ui/Avatar";
import { GoogleLogo, Icon } from "@/components/ui/Icon";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import type { SumberFoto } from "@/lib/profil";

const TIPE = ["image/jpeg", "image/png", "image/webp"];
const MAKS = 2 * 1024 * 1024;

const KET: Record<SumberFoto, string> = {
  google: "Foto dari akun Google",
  unggahan: "Foto unggahan Anda",
  kosong: "Foto default (inisial nama)",
};

/**
 * [TAMBAHAN] Foto profil pelanggan.
 * - Masuk dengan Google: memakai foto akun Google secara otomatis.
 * - Daftar dengan email: inisial nama sebagai foto default.
 * - Pelanggan dapat mengganti (klik / seret foto ke lingkaran) dan menghapus foto unggahannya.
 */
export function FotoProfil({ nama, src, sumber, adaGoogle }: { nama: string; src: string | null; sumber: SumberFoto; adaGoogle: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [galat, setGalat] = useState("");
  const [seret, setSeret] = useState(false);

  useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
  }, [pratinjau]);

  const pilih = (file: File | undefined) => {
    setGalat("");
    if (!file) return;
    if (!TIPE.includes(file.type)) return setGalat("Format foto harus JPG, PNG, atau WEBP.");
    if (file.size > MAKS) return setGalat("Ukuran foto maksimal 2 MB.");
    // File hasil seret dimasukkan ke input agar ikut terkirim bersama formulir.
    if (input.current && input.current.files?.[0] !== file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.current.files = dt.files;
    }
    setPratinjau(URL.createObjectURL(file));
  };

  const batal = () => {
    if (input.current) input.current.value = "";
    setPratinjau(null);
    setGalat("");
  };

  const lepas = (e: DragEvent) => {
    e.preventDefault();
    setSeret(false);
    pilih(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="flex w-full max-w-56 shrink-0 flex-col items-center gap-2 text-center sm:w-52">
      <ActionForm action={ubahFotoProfil} encType="multipart/form-data" resetOnSuccess className="flex flex-col items-center gap-3">
        <BersihkanSetelahBerhasil onBerhasil={() => setPratinjau(null)} />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setSeret(true);
          }}
          onDragLeave={() => setSeret(false)}
          onDrop={lepas}
          className="group relative"
        >
          <button
            type="button"
            onClick={() => input.current?.click()}
            aria-label={`${sumber === "kosong" ? "Pasang" : "Ganti"} foto profil`}
            className={`relative block rounded-full ring-4 transition duration-300 ease-[var(--ease-lentur)] focus-visible:outline-none focus-visible:ring-madu-400 ${
              seret ? "scale-105 ring-madu-400" : pratinjau ? "ring-madu-300" : "ring-white"
            } shadow-serat`}
          >
            <Avatar nama={nama} src={pratinjau ?? src} className="h-28 w-28 text-3xl sm:h-32 sm:w-32 sm:text-4xl" />
            <span className="absolute inset-0 grid place-items-center rounded-full bg-kayu-950/55 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden>
              <span className="flex flex-col items-center gap-1 text-xs font-semibold">
                <Icon name="kamera" className="h-6 w-6" />
                {seret ? "Lepaskan di sini" : "Ganti foto"}
              </span>
            </span>
          </button>
          <span aria-hidden className="pointer-events-none absolute right-1 bottom-1 grid h-9 w-9 place-items-center rounded-full bg-madu-400 text-kayu-950 shadow-md ring-4 ring-white transition-transform duration-300 group-hover:scale-110">
            <Icon name="kamera" className="h-4 w-4" />
          </span>
          {pratinjau && (
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 rounded-full bg-madu-400 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-kayu-950 shadow">
              Pratinjau
            </span>
          )}
        </div>
        <input
          ref={input}
          type="file"
          name="foto"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => pilih(e.target.files?.[0])}
        />

        {pratinjau ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <SubmitButton className="btn-dark btn-sm" pendingText="Mengunggah…">Simpan foto</SubmitButton>
            <button type="button" onClick={batal} className="btn-outline btn-sm">Batal</button>
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-stone-500">
            {sumber === "google" ? <GoogleLogo className="h-3.5 w-3.5" /> : <Icon name={sumber === "unggahan" ? "kamera" : "user"} className="h-3.5 w-3.5" aria-hidden />}
            {KET[sumber]}
          </p>
        )}
        {galat && <p role="alert" className="text-xs font-medium text-red-700">{galat}</p>}
      </ActionForm>

      {/* Formulir tetap terpasang agar notifikasi hasil hapus sempat tampil setelah foto hilang. */}
      <ActionForm action={hapusFotoProfil}>
        {!pratinjau && sumber === "unggahan" && (
          <TombolKonfirmasi
            className="link text-xs"
            judul={adaGoogle ? "Ganti ke foto Google?" : "Hapus foto profil?"}
            pesan={adaGoogle ? "Foto yang Anda unggah dihapus dan diganti foto dari akun Google." : "Foto yang Anda unggah dihapus. Profil kembali memakai inisial nama."}
            labelYa={adaGoogle ? "Ya, pakai foto Google" : "Ya, hapus foto"}
          >
            {adaGoogle ? "Kembali ke foto Google" : "Hapus foto"}
          </TombolKonfirmasi>
        )}
      </ActionForm>
      {!pratinjau && <p className="text-[11px] leading-snug text-stone-500">Klik atau seret foto ke lingkaran. JPG, PNG, WEBP, maks. 2 MB.</p>}
    </div>
  );
}

function BersihkanSetelahBerhasil({ onBerhasil }: { onBerhasil: () => void }) {
  const hasil = useHasilForm();
  useEffect(() => {
    if (hasil?.ok) onBerhasil();
    // Hanya bereaksi pada hasil baru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasil]);
  return null;
}
