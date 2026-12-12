import Link from "next/link";
import type { Metadata } from "next";
import { kirimUlasan, konfirmasiDiterima } from "@/actions/pesanan";
import { BatalkanPesanan } from "@/components/BatalkanPesanan";
import { ProductImage } from "@/components/ProductCard";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { Badge, Breadcrumb, EmptyState, Notice, Stars } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { getPerusahaan } from "@/lib/data";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  LABEL_METODE_PEMBAYARAN,
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  type MetodePengiriman,
  type StatusPesanan,
  tahapIndex,
  timeline,
} from "@/lib/pesanan";
import { type DetailPesanan, getPesananPelanggan } from "@/lib/pesanan-data";
import { RatingInput } from "./RatingInput";

export const metadata: Metadata = { title: "Pesanan saya & ulasan", robots: { index: false } };

type Props = { searchParams: Promise<{ filter?: string; kode?: string; diterima?: string; gagal?: string }> };

const FILTER = {
  semua: { label: "Semua pesanan", where: "" },
  menunggu: { label: "Menunggu pembayaran", where: "AND p.status_pesanan = 'menunggu_pembayaran'" },
  diproses: { label: "Diproses", where: "AND p.status_pesanan IN ('dibayar','disiapkan','dikirim','siap_diambil')" },
  selesai: { label: "Selesai", where: "AND p.status_pesanan = 'selesai'" },
} as const;
type Filter = keyof typeof FILTER;

/** Penjelasan singkat tahap saat ini dan apa yang perlu dilakukan pelanggan. */
function keteranganStatus(d: DetailPesanan): string {
  const antar = d.metode_pengiriman === "pengantaran";
  switch (d.status_pesanan) {
    case "menunggu_pembayaran":
      return d.status_pembayaran === "menunggu_verifikasi"
        ? "Bukti transfer sedang diperiksa admin. Pesanan diproses setelah pembayaran dinyatakan lunas."
        : "Selesaikan pembayaran agar pesanan dapat diproses.";
    case "dibayar":
      return "Pembayaran sudah diterima. Pesanan menunggu disiapkan oleh Jati Kembang.";
    case "disiapkan":
      return antar
        ? "Pesanan sedang disiapkan. Status berubah menjadi Dikirim saat barang berangkat ke alamat Anda."
        : "Pesanan sedang disiapkan. Status berubah menjadi Siap diambil saat barang bisa diambil.";
    case "dikirim":
      return "Pesanan sedang diantar. Setelah barang sampai dan sudah Anda periksa, tekan tombol Pesanan sudah diterima.";
    case "siap_diambil":
      return "Pesanan siap diambil di lokasi Jati Kembang. Status menjadi Selesai setelah barang diambil.";
    case "selesai":
      return "Pesanan selesai. Beri ulasan untuk setiap produk yang Anda beli.";
    case "dibatalkan":
      return "Pesanan ini dibatalkan.";
  }
}

// Wireframe P11 (Gambar 3.33): riwayat & status pesanan, detail, konfirmasi diterima, dan ulasan.
export default async function PesananSayaPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await requireUser("/pesanan-saya");
  const filter: Filter = sp.filter && sp.filter in FILTER ? (sp.filter as Filter) : "semua";

  const daftar = await query<{
    kode_pesanan: string;
    tanggal_pesanan: Date;
    metode_pengiriman: MetodePengiriman;
    metode_pembayaran: keyof typeof LABEL_METODE_PEMBAYARAN | null;
    total_harga: number;
    status_pesanan: StatusPesanan;
    jumlah_produk: number;
    jumlah_diulas: number;
  }>(
    `SELECT p.kode_pesanan, p.tanggal_pesanan, p.metode_pengiriman, pb.metode_pembayaran, p.total_harga, p.status_pesanan,
            (SELECT COUNT(DISTINCT dp.id_produk) FROM detail_pesanan dp WHERE dp.id_pesanan = p.id_pesanan) AS jumlah_produk,
            (SELECT COUNT(*) FROM ulasan u WHERE u.id_pesanan = p.id_pesanan) AS jumlah_diulas
     FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     WHERE p.id_user = ? ${FILTER[filter].where}
     ORDER BY p.id_pesanan DESC`,
    [user.id],
  );

  const detail = sp.kode ? await getPesananPelanggan(sp.kode, user.id) : null;
  const ulasanDetail = detail
    ? await query<{ id_produk: number; rating: number; komentar: string; tanggal_ulasan: Date }>(
        "SELECT id_produk, rating, komentar, tanggal_ulasan FROM ulasan WHERE id_pesanan = ?",
        [detail.id_pesanan],
      )
    : [];
  const ulasanPer = new Map(ulasanDetail.map((u) => [u.id_produk, u]));
  const perusahaan = detail?.status_pesanan === "siap_diambil" ? await getPerusahaan() : null;
  const sisaUlasan = detail ? detail.items.filter((i) => !ulasanPer.has(i.id_produk)).length : 0;

  const linkDetail = (kode: string, hash = "detail") =>
    `/pesanan-saya?kode=${kode}${filter !== "semua" ? `&filter=${filter}` : ""}#${hash}`;

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Pesanan saya & ulasan" }]} />
      <h1 className="h-page">Pesanan saya &amp; ulasan</h1>

      <nav aria-label="Filter pesanan" className="mt-6 flex flex-wrap gap-2">
        {(Object.keys(FILTER) as Filter[]).map((v) => (
          <Link
            key={v}
            href={v === "semua" ? "/pesanan-saya" : `/pesanan-saya?filter=${v}`}
            aria-current={filter === v ? "page" : undefined}
            className={`chip px-4 py-2 text-sm ${filter === v ? "chip-aktif" : ""}`}
          >
            {FILTER[v].label}
          </Link>
        ))}
      </nav>

      {daftar.length === 0 ? (
        <div className="mt-6">
          <EmptyState title={filter === "semua" ? "Belum ada pesanan." : `Tidak ada pesanan dengan status “${FILTER[filter].label}”.`} icon="paket">
            <Link href="/katalog" className="btn-accent mt-4">Mulai belanja di katalog</Link>
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {daftar.map((d) => {
            const belumDiulas = d.status_pesanan === "selesai" ? d.jumlah_produk - d.jumlah_diulas : 0;
            return (
              <li
                key={d.kode_pesanan}
                className={`card flex flex-wrap items-center gap-x-6 gap-y-3 p-4 ${detail?.kode_pesanan === d.kode_pesanan ? "border-kayu-900 ring-1 ring-kayu-900" : ""}`}
              >
                <div className="min-w-36">
                  <p className="font-semibold text-kayu-950">{d.kode_pesanan}</p>
                  <p className="text-xs text-stone-500">{formatTanggal(d.tanggal_pesanan)}</p>
                </div>
                <div className="min-w-32 text-sm">
                  <p className="text-xs text-stone-500">Penerimaan</p>
                  <p>{LABEL_PENGIRIMAN[d.metode_pengiriman]}</p>
                </div>
                <div className="min-w-32 text-sm">
                  <p className="text-xs text-stone-500">Metode bayar</p>
                  <p>{d.metode_pembayaran ? LABEL_METODE_PEMBAYARAN[d.metode_pembayaran] : "Belum dipilih"}</p>
                </div>
                <div className="min-w-28 text-sm">
                  <p className="text-xs text-stone-500">Total</p>
                  <p className="font-bold text-kayu-800">{formatRupiah(d.total_harga)}</p>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <Badge status={d.status_pesanan}>{LABEL_STATUS_PESANAN[d.status_pesanan]}</Badge>
                  {belumDiulas > 0 && <span className="text-xs font-medium text-madu-600">{belumDiulas} produk belum diulas</span>}
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                  {d.status_pesanan === "menunggu_pembayaran" ? (
                    <Link href={`/pembayaran/${d.kode_pesanan}`} className="btn-accent btn-sm">Bayar sekarang</Link>
                  ) : d.status_pesanan === "dikirim" ? (
                    <Link href={linkDetail(d.kode_pesanan, "konfirmasi")} className="btn-accent btn-sm">Konfirmasi diterima</Link>
                  ) : belumDiulas > 0 ? (
                    <Link href={linkDetail(d.kode_pesanan, "ulasan")} className="btn-accent btn-sm">
                      <Icon name="bintang" className="h-4 w-4" /> Beri ulasan
                    </Link>
                  ) : null}
                  <Link href={linkDetail(d.kode_pesanan)} className="btn-outline btn-sm">Lihat detail</Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {sp.kode && !detail && <div className="mt-6"><Notice tone="bahaya">Pesanan tidak ditemukan.</Notice></div>}

      {detail && (
        <section id="detail" className="card mt-8 scroll-mt-36 p-6" aria-labelledby="judul-detail">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="judul-detail" className="font-display text-xl font-bold">Detail {detail.kode_pesanan}</h2>
              <Badge status={detail.status_pesanan}>{LABEL_STATUS_PESANAN[detail.status_pesanan]}</Badge>
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.status_pesanan === "menunggu_pembayaran" && (
                <Link href={`/pembayaran/${detail.kode_pesanan}`} className="btn-accent btn-sm">Bayar sekarang</Link>
              )}
              <BatalkanPesanan p={detail} />
              {detail.status_pembayaran === "lunas" && (
                <Link href={`/invoice/${detail.kode_pesanan}`} className="btn-outline btn-sm"><Icon name="struk" className="h-4 w-4" /> Lihat invoice</Link>
              )}
            </div>
          </div>
          <p className="mt-1 text-sm text-stone-600">
            Dipesan {formatTanggal(detail.tanggal_pesanan)} • Status pembayaran: {LABEL_STATUS_PEMBAYARAN[detail.status_pembayaran]}
            {detail.metode_pembayaran ? ` (${LABEL_METODE_PEMBAYARAN[detail.metode_pembayaran]})` : ""}
          </p>

          {sp.diterima === "1" && (
            <div className="mt-4"><Notice tone="sukses">Terima kasih, pesanan sudah dikonfirmasi diterima dan berstatus selesai.</Notice></div>
          )}
          {sp.gagal === "diterima" && (
            <div className="mt-4"><Notice tone="bahaya">Konfirmasi hanya dapat dilakukan untuk pesanan pengantaran yang berstatus Dikirim.</Notice></div>
          )}

          {detail.status_pesanan !== "menunggu_pembayaran" && detail.status_pesanan !== "dibatalkan" && (
            <ol className="mt-6 grid grid-cols-5 gap-1 sm:gap-2" aria-label="Tahapan pesanan">
              {timeline(detail.metode_pengiriman).map((t, i, arr) => {
                const idx = tahapIndex(detail.metode_pengiriman, detail.status_pesanan);
                const aktif = i <= idx;
                return (
                  <li key={t.key} className="relative flex flex-col items-center text-center" aria-current={i === idx ? "step" : undefined}>
                    {i < arr.length - 1 && <span aria-hidden className={`absolute left-1/2 top-4 h-0.5 w-full ${i < idx ? "bg-green-600" : "bg-kayu-200"}`} />}
                    <span className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 ${aktif ? "border-green-600 bg-green-600 text-white" : "border-kayu-200 bg-white text-stone-400"}`}>
                      {aktif ? <Icon name="centang" className="h-4 w-4" /> : <span className="text-xs font-bold">{i + 1}</span>}
                    </span>
                    <span className={`mt-2 text-xs ${aktif ? "font-semibold text-green-800" : "text-stone-500"}`}>
                      {t.label}
                      {aktif && <span className="sr-only"> (sudah)</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          <p className="mt-5 rounded-xl border border-kayu-100 bg-kayu-50 p-4 text-sm text-kayu-900">
            <strong>Status saat ini:</strong> {keteranganStatus(detail)}
            {perusahaan && (
              <span className="mt-1 block text-stone-600">
                Lokasi pengambilan: {perusahaan.alamat}
                {perusahaan.no_telepon ? ` • Telepon ${perusahaan.no_telepon}` : ""}
              </span>
            )}
          </p>

          {detail.status_pesanan === "dikirim" && detail.metode_pengiriman === "pengantaran" && (
            <form id="konfirmasi" action={konfirmasiDiterima} className="mt-4 flex scroll-mt-36 flex-wrap items-center gap-3 rounded-xl border-2 border-madu-300 bg-madu-100/40 p-4">
              <input type="hidden" name="kode" value={detail.kode_pesanan} />
              <p className="flex-1 text-sm">
                Barang sudah sampai di alamat Anda? Konfirmasi agar pesanan selesai dan Anda dapat memberi ulasan.
              </p>
              <SubmitButton className="btn-accent btn-sm">
                <Icon name="centang" className="h-4 w-4" /> Pesanan sudah diterima
              </SubmitButton>
            </form>
          )}

          <ul className="mt-6 divide-y divide-kayu-100 rounded-xl border border-kayu-100">
            {detail.items.map((i) => (
              <li key={i.id_produk} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <ProductImage produk={i} className="w-16 rounded-lg" width={80} height={60} />
                <Link href={`/produk/${i.slug}`} className="min-w-40 flex-1 font-medium hover:underline">{i.nama_produk}</Link>
                <span className="text-stone-600">{formatRupiah(i.harga)} × {i.jumlah}</span>
                <span className="w-32 text-right font-semibold">{formatRupiah(i.subtotal)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 grid gap-4 text-sm md:grid-cols-2">
            <div className="rounded-xl bg-kayu-50 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <Icon name={detail.metode_pengiriman === "pickup" ? "toko" : "truk"} className="h-5 w-5 text-madu-600" />
                {LABEL_PENGIRIMAN[detail.metode_pengiriman]}{detail.layanan_pengiriman ? ` — ${detail.layanan_pengiriman}` : ""}
              </p>
              {detail.alamat_pengiriman ? (
                <p className="mt-1 text-stone-600">
                  {detail.nama_penerima ? `${detail.nama_penerima} • ` : ""}{detail.alamat_pengiriman}, {detail.kode_pos}
                </p>
              ) : (
                <p className="mt-1 text-stone-600">Ambil di lokasi perusahaan setelah status “Siap diambil”.</p>
              )}
              {detail.estimasi_pengiriman && <p className="text-stone-600">Estimasi: {detail.estimasi_pengiriman}</p>}
              {detail.tanggal_kirim && <p className="text-stone-600">Tanggal kirim: {formatTanggal(detail.tanggal_kirim)}</p>}
              {detail.no_resi && <p className="text-stone-600">No. resi: <strong className="text-kayu-950">{detail.no_resi}</strong></p>}
              {detail.tanggal_diambil && <p className="text-stone-600">Diambil: {formatTanggal(detail.tanggal_diambil)}</p>}
            </div>
            <div className="rounded-xl bg-kayu-50 p-4 md:text-right">
              <p className="text-stone-600">Subtotal produk: {formatRupiah(detail.total_harga - detail.biaya_pengiriman)}</p>
              <p className="text-stone-600">Biaya pengantaran: {formatRupiah(detail.biaya_pengiriman)}</p>
              <p className="mt-1 text-lg font-bold text-kayu-800">Total: {formatRupiah(detail.total_harga)}</p>
            </div>
          </div>

          <div id="ulasan" className="mt-6 scroll-mt-36 border-t border-kayu-100 pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="h-section">Beri ulasan produk</h3>
              {detail.status_pesanan === "selesai" && (
                <p className="text-sm text-stone-600">
                  {detail.items.length - sisaUlasan} dari {detail.items.length} produk sudah diulas
                </p>
              )}
            </div>
            {detail.status_pesanan !== "selesai" ? (
              <p className="mt-2 text-sm text-stone-600">
                Form ulasan tersedia setelah pesanan selesai
                {detail.metode_pengiriman === "pengantaran" ? " (setelah Anda mengonfirmasi pesanan diterima)." : " (setelah barang diambil)."}
              </p>
            ) : (
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {detail.items.map((i) => {
                  const u = ulasanPer.get(i.id_produk);
                  return u ? (
                    <div key={i.id_produk} className="flex gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm">
                      <ProductImage produk={i} className="w-16 shrink-0 self-start rounded-lg" width={80} height={60} />
                      <div>
                        <p className="font-semibold">{i.nama_produk}</p>
                        <p className="mt-1"><Stars value={u.rating} /> <span className="text-xs text-stone-500">{formatTanggal(u.tanggal_ulasan)}</span></p>
                        <p className="mt-1">“{u.komentar}”</p>
                        <Link href={`/produk/${i.slug}#ulasan`} className="link mt-2 inline-block text-xs">Lihat di halaman produk</Link>
                      </div>
                    </div>
                  ) : (
                    <ActionForm key={i.id_produk} action={kirimUlasan} className="space-y-3 rounded-xl border border-kayu-100 p-4">
                      <div className="flex items-center gap-3">
                        <ProductImage produk={i} className="w-16 shrink-0 rounded-lg" width={80} height={60} />
                        <p className="font-semibold">{i.nama_produk}</p>
                      </div>
                      <input type="hidden" name="id_pesanan" value={detail.id_pesanan} />
                      <input type="hidden" name="id_produk" value={i.id_produk} />
                      <RatingInput />
                      <FieldError name="rating" />
                      <div>
                        <label htmlFor={`komentar-${i.id_produk}`} className="label">Komentar *</label>
                        <textarea id={`komentar-${i.id_produk}`} name="komentar" rows={3} minLength={3} maxLength={1000} required placeholder="Tuliskan pengalaman Anda terhadap produk…" className="input" />
                        <FieldError name="komentar" />
                      </div>
                      <SubmitButton className="btn-dark btn-sm">Kirim ulasan</SubmitButton>
                    </ActionForm>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
