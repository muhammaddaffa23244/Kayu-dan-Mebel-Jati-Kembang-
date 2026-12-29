import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProductImage } from "@/components/ProductCard";
import { PrintButton } from "@/components/ui/PrintButton";
import { Badge, Breadcrumb } from "@/components/ui/Ui";
import { getStaff, requireUser } from "@/lib/auth";
import { getPerusahaan } from "@/lib/data";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { LABEL_METODE_PEMBAYARAN, LABEL_PENGIRIMAN, kodeInvoice } from "@/lib/pesanan";
import { getPesananByKode, getPesananPelanggan } from "@/lib/pesanan-data";

export const metadata: Metadata = { title: "Invoice", robots: { index: false } };

// Wireframe P10 (Gambar 3.32): invoice hanya tersedia setelah pembayaran berhasil.
export default async function InvoicePage({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  // Admin/Superadmin dapat membuka invoice pelanggan dari panel; pelanggan hanya invoice miliknya.
  const staff = await getStaff();
  const p = staff ? await getPesananByKode(kode) : await getPesananPelanggan(kode, (await requireUser(`/invoice/${kode}`)).id);
  if (!p) notFound();
  if (p.status_pembayaran !== "lunas") redirect(staff ? `/admin/pesanan/${p.id_pesanan}` : `/pembayaran/${kode}`);
  const perusahaan = await getPerusahaan();
  const subtotal = p.items.reduce((s, i) => s + i.subtotal, 0);

  return (
    <div className="container-page py-8">
      <div className="no-print">
        <Breadcrumb
          items={
            staff
              ? [{ label: "Panel admin", href: "/admin" }, { label: `Pesanan ${p.kode_pesanan}`, href: `/admin/pesanan/${p.id_pesanan}` }, { label: "Invoice" }]
              : [{ label: "Beranda", href: "/" }, { label: "Pesanan saya", href: "/pesanan-saya" }, { label: "Invoice" }]
          }
        />
      </div>
      <h1 className="h-page no-print">Invoice</h1>

      <article className="card mt-6 p-6 md:p-8">
        <header className="flex flex-wrap justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="flex items-start gap-3">
            <Image src="/brand/logo-gelap.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0" />
            <div>
              <p className="text-lg font-bold">{perusahaan?.nama_perusahaan ?? "Jati Kembang"}</p>
              <p className="max-w-md text-xs text-stone-500">{perusahaan?.alamat}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-stone-500">Nomor invoice</p>
            <p className="text-xl font-bold">{kodeInvoice(p.kode_pesanan)}</p>
            <p className="text-sm text-stone-600">Pesanan {p.kode_pesanan}, {formatTanggal(p.tanggal_pesanan)}</p>
            <Badge status="lunas">Lunas</Badge>
          </div>
        </header>

        <div className="grid gap-6 py-4 md:grid-cols-2">
          <div className="text-sm">
            <p className="font-semibold">Ditagihkan kepada</p>
            <p>{p.nama_user}</p>
            <p className="text-stone-600">{p.email_user} • {p.no_hp_user}</p>
            {p.alamat_pengiriman && <p className="text-stone-600">{p.alamat_pengiriman}, {p.kode_pos}</p>}
            {p.metode_pengiriman === "pengantaran" && perusahaan?.alamat && (
              <p className="mt-2 text-xs text-stone-500">Dikirim dari kantor Jati Kembang: {perusahaan.alamat}</p>
            )}
          </div>
          <dl className="text-sm">
            <p className="font-semibold">Rincian pembayaran</p>
            <div className="flex gap-2"><dt className="text-stone-500">Metode pembayaran:</dt><dd>{p.metode_pembayaran ? LABEL_METODE_PEMBAYARAN[p.metode_pembayaran] : "-"}</dd></div>
            <div className="flex gap-2"><dt className="text-stone-500">Jumlah dibayar:</dt><dd>{formatRupiah(p.jumlah_pembayaran)}</dd></div>
            <div className="flex gap-2"><dt className="text-stone-500">Tanggal bayar:</dt><dd>{formatTanggal(p.tanggal_bayar, true)}</dd></div>
            {p.referensi_trx && <div className="flex gap-2"><dt className="text-stone-500">Referensi transaksi:</dt><dd className="break-all">{p.referensi_trx}</dd></div>}
            <div className="flex gap-2">
              <dt className="text-stone-500">Penerimaan:</dt>
              <dd>{LABEL_PENGIRIMAN[p.metode_pengiriman]}{p.layanan_pengiriman ? ` (${p.layanan_pengiriman})` : ""}</dd>
            </div>
          </dl>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Produk</th><th className="text-right">Harga satuan</th><th className="text-right">Jumlah</th><th className="text-right">Subtotal</th></tr>
            </thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={i.id_produk}>
                  <td>
                    <div className="flex items-center gap-3">
                      <ProductImage produk={i} className="no-print w-14 rounded" width={80} height={60} />
                      <span>{i.nama_produk}<br /><span className="text-xs text-stone-500">{i.ukuran}</span></span>
                    </div>
                  </td>
                  <td className="text-right">{formatRupiah(i.harga)}</td>
                  <td className="text-right">{i.jumlah}</td>
                  <td className="text-right">{formatRupiah(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatRupiah(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>{p.metode_pengiriman === "pickup" ? "Pickup" : "Biaya pengantaran"}</dt><dd>{formatRupiah(p.biaya_pengiriman)}</dd></div>
          <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold"><dt>Total</dt><dd>{formatRupiah(p.total_harga)}</dd></div>
        </dl>
      </article>

      <div className="no-print mt-6 flex flex-wrap gap-2">
        <Link href={`/pesanan-saya?kode=${p.kode_pesanan}#detail`} className="btn-dark">Lihat status pesanan</Link>
        <PrintButton>Unduh / cetak invoice</PrintButton>
        <Link href="/katalog" className="btn-outline">Kembali ke katalog</Link>
      </div>
    </div>
  );
}
