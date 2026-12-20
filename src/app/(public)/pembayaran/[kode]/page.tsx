import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { periksaStatusPembayaran, pilihMetodePembayaran, simulasiPembayaran, unggahBuktiTransfer } from "@/actions/pesanan";
import { TrackEvent } from "@/components/Analytics";
import { BatalkanPesanan, bisaDibatalkan } from "@/components/BatalkanPesanan";
import { RingkasanPesanan } from "@/components/RingkasanPesanan";
import { SisaWaktu } from "@/components/SisaWaktu";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { PendingButton } from "@/components/ui/ConfirmButton";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Badge, Breadcrumb, LangkahBelanja, Notice } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { getPengaturan, getPerusahaan } from "@/lib/data";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { batasBayar, getGatewayStatus, paymentMode, tagihanTerbuka, terapkanHasilPembayaran } from "@/lib/payment";
import { LABEL_METODE_PEMBAYARAN, LABEL_STATUS_PEMBAYARAN, timeline } from "@/lib/pesanan";
import { type DetailPesanan, getPesananPelanggan } from "@/lib/pesanan-data";

export const metadata: Metadata = { title: "Pembayaran", robots: { index: false } };

type Props = {
  params: Promise<{ kode: string }>;
  searchParams: Promise<{ simulasi?: string; berhasil?: string; gagal?: string; diperiksa?: string; order_id?: string }>;
};

// Wireframe P09 (Gambar 3.31)
export default async function PembayaranPage({ params, searchParams }: Props) {
  const { kode } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/pembayaran/${kode}`);
  let p = await getPesananPelanggan(kode, user.id);
  if (!p) notFound();

  const mode = paymentMode();
  // Kembali dari halaman bayar DOKU/Midtrans: sinkronkan status transaksi.
  if (mode !== "simulasi" && p.status_pembayaran === "menunggu" && p.referensi_trx && p.metode_pembayaran !== "transfer_manual") {
    const st = await getGatewayStatus(p.referensi_trx);
    if (st && st.status !== "menunggu" && (st.grossAmount === null || Math.round(st.grossAmount) === Math.round(p.jumlah_pembayaran))) {
      await terapkanHasilPembayaran(p.id_pesanan, st.status);
      p = (await getPesananPelanggan(kode, user.id))!;
    }
  }

  const [pengaturan, perusahaan] = await Promise.all([getPengaturan(), getPerusahaan()]);
  const lunas = p.status_pembayaran === "lunas";
  const dibatalkan = p.status_pesanan === "dibatalkan";
  const bisaBayar = !dibatalkan && p.status_pesanan === "menunggu_pembayaran" && (p.status_pembayaran === "menunggu" || p.status_pembayaran === "gagal");
  const gateway = p.metode_pembayaran && p.metode_pembayaran !== "transfer_manual";
  const tampilSimulasi = bisaBayar && mode === "simulasi" && gateway && p.status_pembayaran === "menunggu";
  const terbuka = bisaBayar && tagihanTerbuka(p);
  const batas = batasBayar(p);
  const kedaluwarsa = bisaBayar && mode !== "simulasi" && gateway && p.status_pembayaran === "menunggu" && Boolean(p.referensi_trx) && !terbuka;
  const tampilTransfer = bisaBayar && p.metode_pembayaran === "transfer_manual" && p.status_pembayaran === "menunggu";

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Pesanan saya", href: "/pesanan-saya" }, { label: "Pembayaran" }]} />
      <h1 className="h-page">Pembayaran</h1>
      <LangkahBelanja aktif={lunas ? 4 : 3} />

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-2xl">Pesanan {p.kode_pesanan}</h2>
              <Badge status={p.status_pembayaran}>{LABEL_STATUS_PEMBAYARAN[p.status_pembayaran]}</Badge>
            </div>
            <p className="mt-1 text-sm text-stone-600">Tanggal pesanan: {formatTanggal(p.tanggal_pesanan, true)}</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3 rounded-xl bg-kayu-50 p-4">
              <div>
                <p className="text-xs text-stone-500">Total tagihan</p>
                <p className="font-display text-4xl text-kayu-800">{formatRupiah(p.jumlah_pembayaran)}</p>
              </div>
              {p.metode_pembayaran && (
                <p className="text-sm text-stone-600">Metode: <strong className="text-kayu-950">{LABEL_METODE_PEMBAYARAN[p.metode_pembayaran]}</strong></p>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {lunas && (
                <>
                  {(sp.berhasil || sp.order_id) && (
                    <TrackEvent
                      name="purchase"
                      params={{
                        transaction_id: p.kode_pesanan,
                        currency: "IDR",
                        value: p.total_harga,
                        shipping: p.biaya_pengiriman,
                        items: p.items.map((i) => ({ item_id: String(i.id_produk), item_name: i.nama_produk, price: i.harga, quantity: i.jumlah })),
                      }}
                    />
                  )}
                  <div className="bayar-berhasil rounded-2xl border border-green-200 bg-gradient-to-b from-green-50 to-white p-5 text-green-950">
                    <div className="flex items-start gap-4">
                      <span className="bayar-berhasil-ikon flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-600 text-white" aria-hidden>
                        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
                          <path className="notif-centang" d="m5 12.5 4.5 4.5L19 7.5" />
                        </svg>
                      </span>
                      <div className="text-sm">
                        <p className="font-display text-xl font-semibold">Pembayaran berhasil</p>
                        <p className="mt-0.5 text-green-900/90">Dibayar pada {formatTanggal(p.tanggal_bayar, true)}. Terima kasih, pesanan Anda masuk ke antrean Jati Kembang.</p>
                      </div>
                    </div>
                    <ol className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Langkah berikutnya">
                      {timeline(p.metode_pengiriman).slice(1, 4).map((t, i) => (
                        <li key={t.key} className="flex items-center gap-2.5 rounded-xl bg-white/80 px-3 py-2.5 text-xs text-stone-700 ring-1 ring-green-100">
                          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-green-100 text-[11px] font-bold text-green-800">{i + 2}</span>
                          <span>
                            <strong className="block text-[13px] text-kayu-950">{t.label}</strong>
                            {i === 0 ? "Tim kami menyiapkan barang" : i === 1 ? (p.metode_pengiriman === "pickup" ? "Anda mendapat kabar di Pesanan saya" : "Barang diantar ke alamat Anda") : p.metode_pengiriman === "pickup" ? "Ambil di lokasi kami" : "Konfirmasi di Pesanan saya"}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/invoice/${p.kode_pesanan}`} className="btn-accent">Lihat invoice</Link>
                    <Link href={`/pesanan-saya?kode=${p.kode_pesanan}`} className="btn-outline">Lihat status pesanan</Link>
                  </div>
                </>
              )}
              {dibatalkan && <Notice tone="bahaya">Pesanan ini telah dibatalkan.</Notice>}
              {p.status_pembayaran === "menunggu_verifikasi" && (
                <Notice tone="peringatan">
                  Bukti transfer sudah dikirim dan menunggu pemeriksaan admin. Status akan berubah menjadi “Lunas” setelah diverifikasi.
                </Notice>
              )}
              {p.status_pembayaran === "gagal" && !dibatalkan && (
                <Notice tone="bahaya">
                  {p.metode_pembayaran === "transfer_manual"
                    ? "Bukti transfer belum bisa kami terima. Kirim ulang bukti yang jelas, atau pilih metode lain."
                    : "Transaksi gagal dan pesanan belum dibayar. Coba lagi atau pilih metode lain."}
                </Notice>
              )}
              {sp.diperiksa && p.status_pembayaran === "menunggu" && (
                <Notice tone="info">Pembayaran belum terkonfirmasi. Periksa status kembali setelah menyelesaikan pembayaran.</Notice>
              )}
            </div>
          </section>

          {tampilSimulasi && (
            <section className="card border-madu-300 bg-madu-100/60 p-6">
              <h2 className="h-section">Mode simulasi payment gateway</h2>
              <p className="mt-1 text-sm text-stone-700">
                Website berjalan dengan <code>PAYMENT_MODE=simulasi</code>: tidak ada kode QR, nomor VA, atau tautan pembayaran
                aktif. Gunakan tombol berikut untuk menguji alur pembayaran {LABEL_METODE_PEMBAYARAN[p.metode_pembayaran!]} berhasil
                atau gagal (Black Box Testing).
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <form action={simulasiPembayaran}>
                  <input type="hidden" name="kode" value={p.kode_pesanan} />
                  <input type="hidden" name="hasil" value="berhasil" />
                  <PendingButton className="btn-accent">Simulasikan pembayaran berhasil</PendingButton>
                </form>
                <form action={simulasiPembayaran}>
                  <input type="hidden" name="kode" value={p.kode_pesanan} />
                  <input type="hidden" name="hasil" value="gagal" />
                  <PendingButton className="btn-outline">Simulasikan pembayaran gagal</PendingButton>
                </form>
              </div>
            </section>
          )}

          {bisaBayar && terbuka && (
            <section className="card overflow-hidden border-kayu-300 p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-kayu-900 px-6 py-4 text-white">
                <h2 className="font-display text-xl">Selesaikan pembayaran</h2>
                <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm">
                  <Icon name="jam" className="h-4 w-4" /> Sisa waktu <SisaWaktu batas={batas!.toISOString()} awal={new Date().toISOString()} />
                </span>
              </div>
              <div className="space-y-4 p-6">
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-stone-500">Metode</dt>
                    <dd className="font-semibold text-kayu-950">{LABEL_METODE_PEMBAYARAN[p.metode_pembayaran!]}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Nominal</dt>
                    <dd className="font-semibold text-kayu-950">{formatRupiah(p.jumlah_pembayaran)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-stone-500">Bayar sebelum</dt>
                    <dd className="font-semibold text-kayu-950">{formatTanggal(batas, true)} WIB</dd>
                  </div>
                </dl>
                <p className="text-sm text-stone-600">
                  Tagihan Anda sudah dibuat dan tetap berlaku walaupun browser ditutup. Buka kembali halaman bayar untuk
                  melihat {p.metode_pembayaran === "qris" ? "kode QR" : p.metode_pembayaran === "virtual_account" ? "nomor Virtual Account" : "instruksi dompet digital"} yang sama.
                </p>
                <div className="flex flex-wrap gap-2">
                  {p.url_pembayaran ? (
                    <a href={p.url_pembayaran} className="btn-accent btn-lg">Lanjutkan pembayaran</a>
                  ) : (
                    <Notice tone="peringatan">Tautan halaman bayar tidak tersimpan. Pilih metode di bawah untuk membuat tagihan baru.</Notice>
                  )}
                  <form action={periksaStatusPembayaran}>
                    <input type="hidden" name="kode" value={p.kode_pesanan} />
                    <PendingButton className="btn-outline btn-lg">Saya sudah bayar, periksa status</PendingButton>
                  </form>
                </div>
              </div>
            </section>
          )}

          {tampilTransfer && (
            <section className="card p-6">
              <h2 className="h-section">Transfer manual</h2>
              <p className="mt-1 text-sm text-stone-600">Tujuan transfer:</p>
              <p className="mt-1 whitespace-pre-line rounded bg-stone-50 p-3 text-sm">{pengaturan.info_transfer_manual}</p>
              <p className="mt-2 text-sm">Nominal: <strong>{formatRupiah(p.jumlah_pembayaran)}</strong></p>
              <ActionForm action={unggahBuktiTransfer} className="mt-4 space-y-3">
                <input type="hidden" name="kode" value={p.kode_pesanan} />
                <div>
                  <label htmlFor="bukti" className="label">Bukti transfer *</label>
                  <input id="bukti" name="bukti" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" required className="input" />
                  <p className="hint">JPG, PNG, WEBP, atau PDF, maks. 2 MB. Bukti diperiksa oleh admin.</p>
                </div>
                <SubmitButton className="btn-dark">Kirim konfirmasi pembayaran</SubmitButton>
              </ActionForm>
            </section>
          )}

          {bisaBayar && kedaluwarsa && (
            <Notice tone="peringatan">
              Batas waktu pembayaran tagihan sebelumnya sudah lewat. Pilih metode di bawah untuk membuat tagihan baru, atau batalkan pesanan.
            </Notice>
          )}

          {bisaBayar && terbuka && p.url_pembayaran ? (
            <details className="card group p-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <span className="h-section">Ganti metode pembayaran</span>
                <Icon name="panah" className="h-5 w-5 rotate-90 text-stone-500 transition-transform group-open:-rotate-90" />
              </summary>
              <p className="mt-2 text-sm text-stone-600">
                Memilih metode lain membuat tagihan baru dengan batas waktu 1 hari. Setelah itu, jangan bayar tagihan sebelumnya.
              </p>
              <PilihMetode p={p} adaTransfer={Boolean(pengaturan.info_transfer_manual)} />
            </details>
          ) : (
            bisaBayar && (
              <section className="card p-6">
                <h2 className="h-section">{p.metode_pembayaran ? "Ubah metode pembayaran" : "Pilih metode pembayaran"}</h2>
                <p className="mt-1 text-sm text-stone-600">
                  Pilih satu metode. Tagihan QRIS, Virtual Account, dan E-Wallet berlaku 1 hari sejak dibuat.
                </p>
                <PilihMetode p={p} adaTransfer={Boolean(pengaturan.info_transfer_manual)} />
              </section>
            )
          )}
        </div>

        <aside className="space-y-6">
          <RingkasanPesanan p={p} alamatAsal={perusahaan?.alamat} />
          {bisaDibatalkan(p) && (
            <div className="card flex flex-wrap items-center justify-between gap-3 p-5 text-sm text-stone-700">
              <p>Berubah pikiran? Pesanan bisa dibatalkan selama belum dibayar.</p>
              <BatalkanPesanan p={p} />
            </div>
          )}
          <div className="card p-5 text-sm text-stone-700">
            <h2 className="h-section">Cara bayar per metode</h2>
            <p className="mt-2"><strong>QRIS:</strong> buka aplikasi yang mendukung QRIS, pindai kode QR yang ditampilkan, pastikan nominal sesuai tagihan, lalu bayar.</p>
            <p className="mt-2"><strong>Virtual Account:</strong> pilih bank, salin nomor VA, lalu bayar nominal tagihan lewat menu Virtual Account.</p>
            <p className="mt-2"><strong>E-Wallet:</strong> pilih dompet digital, buka aplikasinya, lalu setujui pembayaran sesuai nominal tagihan.</p>
            <p className="hint mt-3">Invoice tersedia setelah pembayaran berhasil.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function PilihMetode({ p, adaTransfer }: { p: DetailPesanan; adaTransfer: boolean }) {
  return (
    <ActionForm action={pilihMetodePembayaran} className="mt-4 space-y-3">
      <input type="hidden" name="kode" value={p.kode_pesanan} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            ["qris", "QRIS", "Pindai kode QR", "qr"],
            ["virtual_account", "Virtual Account", "Transfer lewat bank", "kartu"],
            ["e_wallet", "E-Wallet", "Dompet digital", "dompet"],
          ] as const
        ).map(([v, l, d, ikon]) => (
          <label key={v} className="pilih-metode card flex cursor-pointer flex-col gap-2 p-4 text-sm">
            <span className="flex items-center justify-between">
              <span className="pilih-metode-ikon flex h-10 w-10 items-center justify-center rounded-xl bg-kayu-100 text-kayu-800"><Icon name={ikon as IconName} className="h-5 w-5" /></span>
              <input type="radio" name="metode" value={v} defaultChecked={p.metode_pembayaran === v} className="h-4 w-4 accent-kayu-900" />
            </span>
            <span><strong>{l}</strong><br /><span className="text-xs text-stone-500">{d}</span></span>
          </label>
        ))}
      </div>
      {adaTransfer && (
        <label className="flex items-center gap-2 text-sm">
          <input type="radio" name="metode" value="transfer_manual" defaultChecked={p.metode_pembayaran === "transfer_manual"} />
          Transfer manual (unggah bukti, diperiksa admin)
        </label>
      )}
      <SubmitButton className="btn-dark btn-lg">Lanjut ke instruksi pembayaran</SubmitButton>
    </ActionForm>
  );
}
