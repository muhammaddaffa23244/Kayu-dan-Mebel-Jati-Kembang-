"use client";

import { createContext, useContext } from "react";
import { Icon } from "@/components/ui/Icon";

/*
 * [TAMBAHAN] Mode maintenance di sisi pelanggan: status toko dibagikan ke semua komponen publik
 * (mis. FormBeli di halaman produk dan pop-up Lihat cepat) agar tombol beli ikut nonaktif.
 * Penolakan sebenarnya tetap dilakukan di server action (src/lib/toko.ts).
 */

type Status = { tutup: boolean; pesan: string };
const Konteks = createContext<Status>({ tutup: false, pesan: "" });

export function PenyediaStatusToko({ status, children }: { status: Status; children: React.ReactNode }) {
  return <Konteks.Provider value={status}>{children}</Konteks.Provider>;
}

export function useStatusToko(): Status {
  return useContext(Konteks);
}

/** Pita pemberitahuan di bawah navbar selama toko tutup. */
export function BannerTokoTutup() {
  const { tutup, pesan } = useStatusToko();
  if (!tutup) return null;
  return (
    <div role="status" className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="container-page flex items-start gap-3 py-3 text-sm">
        <Icon name="peringatan" className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden />
        <p>
          <span className="font-semibold">Toko sedang tutup. </span>
          {pesan}
        </p>
      </div>
    </div>
  );
}
