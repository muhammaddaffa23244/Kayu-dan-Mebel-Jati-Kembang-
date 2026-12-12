"use client";

/** Membuka dialog cetak browser; pilih "Simpan sebagai PDF" untuk mengunduh. */
export function PrintButton({ children = "Unduh / cetak", className = "btn-outline" }: { children?: React.ReactNode; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      {children}
    </button>
  );
}
