"use client";

import Link from "next/link";
import { useState } from "react";
import { buatPesanan } from "@/actions/pesanan";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { formatRupiah } from "@/lib/format";

type Layanan = { id_layanan: number; nama_layanan: string; biaya: number; estimasi: string | null };
type Alamat = { nama: string; no_hp: string; alamat: string; kode_pos: string };

/*
 * Checkout (Activity Diagram 3, Wireframe P07 & P08):
 * pilih pengantaran → alamat + layanan + estimasi, atau pickup → informasi
 * lokasi + persetujuan; lalu ringkasan pesanan dan total biaya.
 */
export function CheckoutForm({
  items,
  subtotal,
  layanan,
  alamatTersimpan,
  alamatPerusahaan,
}: {
  items: { nama: string; jumlah: number; harga: number }[];
  subtotal: number;
  layanan: Layanan[];
  alamatTersimpan: Alamat;
  alamatPerusahaan: string;
}) {
  const adaLayanan = layanan.length > 0;
  const [metode, setMetode] = useState<"pengantaran" | "pickup">(adaLayanan ? "pengantaran" : "pickup");
  const [alamatMode, setAlamatMode] = useState<"tersimpan" | "baru">("tersimpan");
  const [idLayanan, setIdLayanan] = useState<number | null>(layanan[0]?.id_layanan ?? null);

  const dipilih = layanan.find((l) => l.id_layanan === idLayanan) ?? null;
  const biaya = metode === "pengantaran" ? (dipilih?.biaya ?? 0) : 0;

  const pilihan = (aktif: boolean) =>
    `card flex cursor-pointer items-start gap-3 p-4 transition ${aktif ? "border-kayu-900 ring-2 ring-kayu-900" : "hover:border-kayu-300"}`;

  return (
    <ActionForm action={buatPesanan} className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <fieldset>
          <legend className="h-section">1. Metode penerimaan</legend>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className={`${pilihan(metode === "pengantaran")} ${!adaLayanan ? "cursor-not-allowed opacity-50" : ""}`}>
              <input
                type="radio"
                name="metode"
                value="pengantaran"
                checked={metode === "pengantaran"}
                onChange={() => setMetode("pengantaran")}
                disabled={!adaLayanan}
                className="sr-only"
              />
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-kayu-100 text-kayu-800"><Icon name="truk" className="h-6 w-6" /></span>
              <span>
                <span className="block font-semibold">Pengantaran</span>
                <span className="block text-xs text-stone-500">Diantar ke alamat Anda</span>
              </span>
            </label>
            <label className={pilihan(metode === "pickup")}>
              <input type="radio" name="metode" value="pickup" checked={metode === "pickup"} onChange={() => setMetode("pickup")} className="sr-only" />
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-kayu-100 text-kayu-800"><Icon name="toko" className="h-6 w-6" /></span>
              <span>
                <span className="block font-semibold">Pickup di lokasi</span>
                <span className="block text-xs text-stone-500">Ambil sendiri, tanpa biaya pengantaran</span>
              </span>
            </label>
          </div>
          {!adaLayanan && <p className="hint">Layanan pengantaran belum tersedia. Pesanan bisa diambil langsung di lokasi kami.</p>}
        </fieldset>

        {metode === "pengantaran" ? (
          <>
            {alamatPerusahaan && (
              <div className="flex items-start gap-3 rounded-xl border border-kayu-200 bg-kayu-50 p-4 text-sm">
                <Icon name="toko" className="mt-0.5 h-5 w-5 shrink-0 text-madu-600" />
                <p>
                  <strong className="block text-kayu-950">Dikirim dari kantor Jati Kembang</strong>
                  <span className="text-stone-600">{alamatPerusahaan}</span>
                </p>
              </div>
            )}
            <fieldset className="space-y-3">
              <legend className="h-section">2. Alamat pengantaran</legend>
              <label className={pilihan(alamatMode === "tersimpan")}>
                <input type="radio" name="alamat_mode" value="tersimpan" checked={alamatMode === "tersimpan"} onChange={() => setAlamatMode("tersimpan")} className="mt-1 accent-kayu-900" />
                <span className="text-sm">
                  <strong className="block">Alamat tersimpan</strong>
                  {alamatTersimpan.nama} • {alamatTersimpan.no_hp}
                  <br />
                  <span className="text-stone-600">{alamatTersimpan.alamat}, {alamatTersimpan.kode_pos}</span>
                  <br />
                  <Link href="/akun" className="link text-xs">Ubah alamat tersimpan</Link>
                </span>
              </label>
              <label className={pilihan(alamatMode === "baru")}>
                <input type="radio" name="alamat_mode" value="baru" checked={alamatMode === "baru"} onChange={() => setAlamatMode("baru")} className="mt-1 accent-kayu-900" />
                <strong className="text-sm">Gunakan alamat lain</strong>
              </label>

              {alamatMode === "tersimpan" ? (
                <>
                  <input type="hidden" name="nama_penerima" value={alamatTersimpan.nama} />
                  <input type="hidden" name="no_hp_penerima" value={alamatTersimpan.no_hp} />
                  <input type="hidden" name="alamat" value={alamatTersimpan.alamat} />
                  <input type="hidden" name="kode_pos" value={alamatTersimpan.kode_pos} />
                </>
              ) : (
                <div className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="nama_penerima" className="label">Nama penerima *</label>
                    <input id="nama_penerima" name="nama_penerima" required className="input" />
                    <FieldError name="nama_penerima" />
                  </div>
                  <div>
                    <label htmlFor="no_hp_penerima" className="label">Nomor HP *</label>
                    <input id="no_hp_penerima" name="no_hp_penerima" type="tel" required placeholder="08xxxxxxxxxx" className="input" />
                    <FieldError name="no_hp_penerima" />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="alamat" className="label">Alamat *</label>
                    <textarea id="alamat" name="alamat" rows={3} required className="input" />
                    <FieldError name="alamat" />
                  </div>
                  <div>
                    <label htmlFor="kode_pos" className="label">Kode pos *</label>
                    <input id="kode_pos" name="kode_pos" inputMode="numeric" maxLength={5} required className="input" />
                    <FieldError name="kode_pos" />
                  </div>
                </div>
              )}
            </fieldset>

            <fieldset className="space-y-3">
              <legend className="h-section">3. Layanan pengantaran</legend>
              {layanan.map((l) => (
                <label key={l.id_layanan} className={pilihan(idLayanan === l.id_layanan)}>
                  <input
                    type="radio"
                    name="id_layanan"
                    value={l.id_layanan}
                    checked={idLayanan === l.id_layanan}
                    onChange={() => setIdLayanan(l.id_layanan)}
                    className="mt-1 accent-kayu-900"
                  />
                  <span className="flex flex-1 flex-wrap justify-between gap-2 text-sm">
                    <span>
                      <strong className="block">{l.nama_layanan}</strong>
                      {l.estimasi && <span className="text-stone-500">Estimasi {l.estimasi}</span>}
                    </span>
                    <strong className="text-kayu-800">{formatRupiah(l.biaya)}</strong>
                  </span>
                </label>
              ))}
              <FieldError name="id_layanan" />
              <p className="hint">Cakupan dan estimasi pengantaran perlu dikonfirmasi perusahaan.</p>
            </fieldset>
          </>
        ) : (
          <section className="card p-5">
            <h2 className="h-section">2. Ambil di lokasi</h2>
            <address className="mt-2 flex gap-2 not-italic text-sm text-stone-700">
              <Icon name="lokasi" className="h-5 w-5 shrink-0 text-madu-600" /> {alamatPerusahaan}
            </address>
            <p className="mt-2 text-sm text-stone-600">
              Ambil setelah status pesanan “Siap diambil”. Informasi kesiapan tampil di halaman Pesanan saya.
            </p>
            <label className="mt-4 flex items-center gap-2 rounded-lg bg-kayu-50 p-3 text-sm font-medium">
              <input type="checkbox" name="setuju_pickup" required className="h-4 w-4 accent-kayu-900" />
              Saya menyetujui pilihan pickup di lokasi.
            </label>
            <FieldError name="setuju_pickup" />
            <p className="hint">Pickup tidak dikenai biaya pengantaran.</p>
          </section>
        )}
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-36">
        <h2 className="h-section">Ringkasan pesanan</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {items.map((i, n) => (
            <li key={n} className="flex justify-between gap-3">
              <span className="text-stone-700">{i.nama} <span className="text-stone-400">× {i.jumlah}</span></span>
              <span className="shrink-0">{formatRupiah(i.harga * i.jumlah)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1.5 border-t border-kayu-100 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-stone-600">Subtotal</dt><dd>{formatRupiah(subtotal)}</dd></div>
          <div className="flex justify-between">
            <dt className="text-stone-600">{metode === "pickup" ? "Pickup" : "Biaya pengantaran"}</dt>
            <dd>{formatRupiah(biaya)}</dd>
          </div>
          <div className="flex justify-between border-t border-kayu-100 pt-3 text-lg font-bold">
            <dt>Total</dt>
            <dd className="text-kayu-800">{formatRupiah(subtotal + biaya)}</dd>
          </div>
        </dl>
        <p role="note" className="mt-5 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
          <Icon name="centang" className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
          Periksa lagi produk, jumlah, dan alamat. Isi pesanan tidak dapat diubah setelah dibuat.
        </p>
        <SubmitButton className="btn-accent btn-lg mt-3 w-full">Lanjut pembayaran</SubmitButton>
        <Link href="/keranjang" className="btn-outline mt-2 w-full">Kembali ke keranjang</Link>
        <p className="hint mt-3 flex gap-1.5"><Icon name="perisai" className="h-4 w-4 shrink-0" /> Metode pembayaran (QRIS, Virtual Account, E-Wallet) dipilih pada langkah berikutnya.</p>
      </aside>
    </ActionForm>
  );
}
