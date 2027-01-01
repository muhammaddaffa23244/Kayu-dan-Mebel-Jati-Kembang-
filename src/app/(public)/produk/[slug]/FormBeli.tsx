"use client";

import { useId, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/Icon";
import { useStatusToko } from "@/components/TokoTutup";
import { formatRupiah } from "@/lib/format";

const MAX = 99;

function Tombol({ ringkas }: { ringkas?: boolean }) {
  const { pending, data } = useFormStatus();
  const aksi = data?.get("aksi");
  const { tutup } = useStatusToko();
  // Mode maintenance: produk tetap tampil, tombol beli diganti keterangan toko tutup.
  if (tutup) {
    return (
      <div className="space-y-2">
        <button type="button" disabled className={`${ringkas ? "btn-dark" : "btn-dark btn-lg"} w-full cursor-not-allowed opacity-60`}>
          Toko sedang tutup
        </button>
        {!ringkas && <p className="text-center text-xs text-stone-500">Pembelian dibuka kembali setelah toko buka. Produk tetap bisa Anda lihat.</p>}
      </div>
    );
  }
  return (
    <div className={`grid gap-2 ${ringkas ? "grid-cols-2" : "grid-cols-1 min-[480px]:grid-cols-2"}`}>
      <button type="submit" name="aksi" value="keranjang" disabled={pending} className={ringkas ? "btn-dark" : "btn-dark btn-lg"}>
        <Icon name="keranjang" className={`h-5 w-5 shrink-0 ${ringkas ? "hidden sm:block" : ""}`} />
        {pending && aksi === "keranjang" ? "Memproses…" : "Tambah ke keranjang"}
      </button>
      <button type="submit" name="aksi" value="beli" disabled={pending} className={ringkas ? "btn-accent" : "btn-accent btn-lg"}>
        {pending && aksi === "beli" ? "Memproses…" : "Beli sekarang"}
      </button>
    </div>
  );
}

/**
 * Formulir beli di halaman produk: jumlah (−/+), subtotal, tambah ke keranjang atau beli langsung.
 * `ringkas`: versi padat untuk bilah beli di pop-up produk (label jumlah tersembunyi, tombol ukuran biasa).
 */
export function FormBeli({
  action,
  idProduk,
  harga,
  ringkas = false,
}: {
  action: (fd: FormData) => Promise<void>;
  idProduk: number;
  harga: number;
  ringkas?: boolean;
}) {
  const [jumlah, setJumlah] = useState(1);
  const idJumlah = useId();
  const atur = (n: number) => setJumlah(Math.min(MAX, Math.max(1, Number.isFinite(n) ? Math.floor(n) : 1)));

  return (
    <form action={action} className={ringkas ? "space-y-3" : "space-y-4"}>
      <input type="hidden" name="id_produk" value={idProduk} />
      <div className={`flex flex-wrap justify-between gap-4 ${ringkas ? "items-center" : "items-end"}`}>
        <div>
          <label htmlFor={idJumlah} className={ringkas ? "sr-only" : "label"}>Jumlah</label>
          <div className="flex items-center rounded-lg border border-kayu-200 bg-white">
            <button type="button" onClick={() => atur(jumlah - 1)} disabled={jumlah <= 1} aria-label="Kurangi jumlah" className="h-11 w-11 text-lg text-kayu-800 hover:bg-kayu-50 disabled:text-stone-300">
              −
            </button>
            <input
              id={idJumlah}
              name="jumlah"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX}
              value={jumlah}
              onChange={(e) => atur(Number(e.target.value))}
              className="h-11 w-14 border-x border-kayu-200 text-center text-sm font-semibold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button type="button" onClick={() => atur(jumlah + 1)} disabled={jumlah >= MAX} aria-label="Tambah jumlah" className="h-11 w-11 text-lg text-kayu-800 hover:bg-kayu-50 disabled:text-stone-300">
              +
            </button>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-stone-500">Subtotal</p>
          <p className="text-xl font-bold text-kayu-950" aria-live="polite">{formatRupiah(harga * jumlah)}</p>
        </div>
      </div>
      <Tombol ringkas={ringkas} />
    </form>
  );
}
