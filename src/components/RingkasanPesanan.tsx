import { formatRupiah } from "@/lib/format";
import { LABEL_PENGIRIMAN } from "@/lib/pesanan";
import type { DetailPesanan } from "@/lib/pesanan-data";

export function RingkasanPesanan({ p, alamatAsal }: { p: DetailPesanan; alamatAsal?: string | null }) {
  const subtotal = p.items.reduce((s, i) => s + i.subtotal, 0);
  return (
    <div className="card p-5">
      <h2 className="h-section">Ringkasan pesanan</h2>
      <ul className="mt-3 space-y-1.5 text-sm text-stone-600">
        {p.items.map((i) => (
          <li key={i.id_produk} className="flex justify-between gap-3">
            <span>{i.nama_produk} × {i.jumlah}</span>
            <span className="shrink-0">{formatRupiah(i.subtotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRupiah(subtotal)}</dd></div>
        <div className="flex justify-between">
          <dt>{p.metode_pengiriman === "pickup" ? "Pickup" : "Biaya pengantaran"}</dt>
          <dd>{formatRupiah(p.biaya_pengiriman)}</dd>
        </div>
        <div className="flex justify-between border-t border-kayu-100 pt-2 text-lg font-bold">
          <dt>Total</dt>
          <dd className="text-kayu-800">{formatRupiah(p.total_harga)}</dd>
        </div>
      </dl>
      <p className="hint mt-3">
        Penerimaan: {LABEL_PENGIRIMAN[p.metode_pengiriman]}
        {p.layanan_pengiriman ? ` (${p.layanan_pengiriman})` : ""}
        {p.alamat_pengiriman ? `. Alamat: ${p.alamat_pengiriman}, ${p.kode_pos}` : ""}
      </p>
      {p.metode_pengiriman === "pengantaran" && alamatAsal && (
        <p className="hint mt-1">Dikirim dari kantor Jati Kembang: {alamatAsal}</p>
      )}
    </div>
  );
}
