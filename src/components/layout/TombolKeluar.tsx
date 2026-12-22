import type { ReactNode } from "react";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";

/** Tombol Keluar panel Admin & Superadmin: selalu bertanya dulu, supaya tidak keluar karena salah pencet. */
export function TombolKeluar({ aksi, children, className }: { aksi: () => Promise<void>; children: ReactNode; className: string }) {
  return (
    <form action={aksi}>
      <TombolKonfirmasi
        judul="Keluar dari panel?"
        pesan="Isian yang belum disimpan di halaman ini akan hilang. Untuk membuka panel lagi, Anda perlu login kembali."
        labelYa="Ya, keluar"
        labelTidak="Tetap di sini"
        nada="keluar"
        label="Keluar"
        className={className}
      >
        {children}
      </TombolKonfirmasi>
    </form>
  );
}
