import Link from "next/link";
import type { Metadata } from "next";
import { kirimUlasan, konfirmasiDiterima } from "@/actions/pesanan";
import { BatalkanPesanan } from "@/components/BatalkanPesanan";
import { TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { ProductImage } from "@/components/ProductCard";
import { SaranModel } from "@/components/SaranModel";
import { TahapanPesanan } from "@/components/TahapanPesanan";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { Icon } from "@/components/ui/Icon";
import { Badge, Breadcrumb, EmptyState, Notice, Stars } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { getPerusahaan } from "@/lib/data";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal, teksUlasan } from "@/lib/format";
import { tagihanTerbuka } from "@/lib/payment";
import {
  keteranganStatusPelanggan,
  nadaStatus,
  tahapIndex,
  timeline,
  LABEL_METODE_PEMBAYARAN,
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  type MetodePengiriman,
  type StatusPesanan,
} from "@/lib/pesanan";
import { getPembayaranBermasalah, getPesananPelanggan } from "@/lib/pesanan-data";
import { PopupDetail } from "./PopupDetail";
import { KomentarUlasan, RatingInput } from "./RatingInput";

export const metadata: Metadata = { title: "Pesanan saya & ulasan", robots: { index: false } };

type Props = { searchParams: Promise<{ filter?: string; kode?: string; diterima?: string; gagal?: string }> };

const FILTER = {
  semua: { label: "Semua pesanan", where: "" },
  menunggu: { label: "Menunggu pembayaran", where: "AND p.status_pesanan = 'menunggu_pembayaran'" },
  diproses: { label: "Diproses", where: "AND p.status_pesanan IN ('dibayar','disiapkan','dikirim','siap_diambil')" },
  selesai: { label: "Selesai", where: "AND p.status_pesanan = 'selesai'" },
} as const;
type Filter = keyof typeof FILTER;

// Wireframe P11 (Gambar 3.33): riwayat & status pesanan, detail, konfirmasi diterima, dan ulasan.
export default async function PesananSayaPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await requireUser("/pesanan-saya");
  const filter: Filter = sp.filter && sp.filter in FILTER ? (sp.filter as Filter) : "semua";

  const daftar = await query<{
    id_pesanan: number;
    kode_pesanan: string;
    tanggal_pesanan: Date;
    metode_pengiriman: MetodePengiriman;
    metode_pembayaran: keyof typeof LABEL_METODE_PEMBAYARAN | null;
    total_harga: number;
    status_pesanan: StatusPesanan;
    jumlah_produk: number;
    jumlah_diulas: number;
    status_pembayaran: string;
    referensi_trx: string | null;
    batas_bayar: Date | null;
  }>(
    `SELECT p.id_pesanan, p.kode_pesanan, p.tanggal_pesanan, p.metode_pengiriman, pb.metode_pembayaran, p.total_harga, p.status_pesanan,
            pb.status_pembayaran, pb.referensi_trx, pb.batas_bayar,
            (SELECT COUNT(DISTINCT dp.id_produk) FROM detail_pesanan dp WHERE dp.id_pesanan = p.id_pesanan) AS jumlah_produk,
            (SELECT COUNT(*) FROM ulasan u WHERE u.id_pesanan = p.id_pesanan) AS jumlah_diulas
     FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     WHERE p.id_user = ? ${FILTER[filter].where}
     ORDER BY p.id_pesanan DESC`,
    [user.id],
  );

  // Foto & nama produk tiap pesanan di daftar: pelanggan mengenali pesanannya dari barangnya, bukan dari kodenya.
  const barisProduk = daftar.length
    ? await query<{ id_pesanan: number; nama_produk: string; gambar: string | null; alt_gambar: string | null }>(
        `SELECT dp.id_pesanan, pr.nama_produk, pr.gambar, pr.alt_gambar
         FROM detail_pesanan dp JOIN produk pr ON pr.id_produk = dp.id_produk
         WHERE dp.id_pesanan IN (${daftar.map(() => "?").join(",")}) ORDER BY dp.id_detail_pesanan`,
        daftar.map((d) => d.id_pesanan),
      )
    : [];
  const produkPer = new Map<number, typeof barisProduk>();
  for (const b of barisProduk) produkPer.set(b.id_pesanan, [...(produkPer.get(b.id_pesanan) ?? []), b]);

  const detail = sp.kode ? await getPesananPelanggan(sp.kode, user.id) : null;
  const ulasanDetail = detail
    ? await query<{ id_produk: number; rating: number; komentar: string; tanggal_ulasan: Date }>(
        "SELECT id_produk, rating, komentar, tanggal_ulasan FROM ulasan WHERE id_pesanan = ?",
        [detail.id_pesanan],
      )
    : [];
  const ulasanPer = new Map(ulasanDetail.map((u) => [u.id_produk, u]));
  const kantor = detail ? await getPerusahaan() : null;
  const danaBermasalah = detail ? await getPembayaranBermasalah(detail.id_pesanan) : [];
  const perusahaan = detail?.status_pesanan === "siap_diambil" ? kantor : null;
  const sisaUlasan = detail ? detail.items.filter((i) => !ulasanPer.has(i.id_produk)).length : 0;

  const linkDetail = (kode: string, hash?: string) =>
    `/pesanan-saya?kode=${kode}${filter !== "semua" ? `&filter=${filter}` : ""}${hash ? `#${hash}` : ""}`;
  // Menutup popup kembali ke daftar dengan filter yang sama.
  const urlTutup = filter === "semua" ? "/pesanan-saya" : `/pesanan-saya?filter=${filter}`;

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
          {filter === "semua" && <SaranModel />}
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {daftar.map((d, urut) => {
            const belumDiulas = d.status_pesanan === "selesai" ? d.jumlah_produk - d.jumlah_diulas : 0;
            const produk = produkPer.get(d.id_pesanan) ?? [];
            const tahap = timeline(d.metode_pengiriman);
            const idx = tahapIndex(d.metode_pengiriman, d.status_pesanan);
            const dipilih = detail?.kode_pesanan === d.kode_pesanan;
            return (
              <li
                key={d.kode_pesanan}
                className="kartu-pesanan card muncul p-4 sm:p-5"
                data-dipilih={dipilih || undefined}
                data-nada={nadaStatus(d.status_pesanan)}
                style={{ animationDelay: `${Math.min(urut, 6) * 45}ms` }}
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="tumpuk-foto" aria-hidden>
                    {produk.slice(0, 3).map((pr, i) => (
                      <ProductImage key={i} produk={pr} alt="" className="h-14 w-14 rounded-xl ring-2 ring-white" width={112} height={112} sizes="56px" />
                    ))}
                    {produk.length > 3 && <span className="tumpuk-sisa">+{produk.length - 3}</span>}
                  </div>
                  <div className="min-w-0 flex-1 basis-52">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <p className="font-semibold text-kayu-950">{d.kode_pesanan}</p>
                      <Badge status={d.status_pesanan}>{LABEL_STATUS_PESANAN[d.status_pesanan]}</Badge>
                    </div>
                    <p className="mt-1 truncate text-sm text-kayu-900">
                      {produk[0]?.nama_produk ?? "Pesanan"}
                      {produk.length > 1 && <span className="text-stone-500"> dan {produk.length - 1} produk lain</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {formatTanggal(d.tanggal_pesanan)} • {LABEL_PENGIRIMAN[d.metode_pengiriman]} •{" "}
                      {d.metode_pembayaran ? LABEL_METODE_PEMBAYARAN[d.metode_pembayaran] : "Metode bayar belum dipilih"}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-stone-500">Total</p>
                    <p className="text-lg font-bold tabular-nums text-kayu-800">{formatRupiah(d.total_harga)}</p>
                  </div>
                </div>

                {idx >= 0 && (
                  <div className="mt-4">
                    <div className="flex gap-1" aria-hidden>
                      {tahap.map((t, i) => (
                        <span key={t.key} className={`h-1.5 flex-1 rounded-full ${i <= idx ? "bg-green-600" : "bg-kayu-100"}`} />
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-stone-600">
                      Tahap {idx + 1} dari {tahap.length}: <strong className="font-semibold text-kayu-900">{tahap[idx].label}</strong>
                      {belumDiulas > 0 && <span className="font-medium text-madu-600"> • {belumDiulas} produk belum diulas</span>}
                    </p>
                  </div>
                )}
                {d.status_pesanan === "menunggu_pembayaran" && (
                  <p className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                    <Icon name="jam" className="h-4 w-4 shrink-0" />
                    {d.batas_bayar && tagihanTerbuka(d)
                      ? <>Tagihan berlaku sampai {formatTanggal(d.batas_bayar, true)} WIB.</>
                      : <>Pesanan diproses setelah pembayaran selesai.</>}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-kayu-100 pt-3">
                  {d.status_pesanan === "menunggu_pembayaran" ? (
                    <Link href={`/pembayaran/${d.kode_pesanan}`} className="btn-accent btn-sm">
                      {tagihanTerbuka(d) ? "Lanjutkan pembayaran" : "Bayar sekarang"}
                    </Link>
                  ) : d.status_pesanan === "dikirim" ? (
                    <Link href={linkDetail(d.kode_pesanan, "konfirmasi")} scroll={false} className="btn-accent btn-sm">Konfirmasi diterima</Link>
                  ) : belumDiulas > 0 ? (
                    <Link href={linkDetail(d.kode_pesanan, "ulasan")} scroll={false} className="btn-accent btn-sm">
                      <Icon name="bintang" className="h-4 w-4" /> Beri ulasan
                    </Link>
                  ) : null}
                  <Link href={linkDetail(d.kode_pesanan)} scroll={false} className="btn-outline btn-sm" aria-haspopup="dialog" aria-current={dipilih ? "true" : undefined}>
                    Lihat detail
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {sp.kode && !detail && <div className="mt-6"><Notice tone="bahaya">Pesanan tidak ditemukan.</Notice></div>}

      {detail && (
        <PopupDetail
          // Kunci ikut berubah setelah "Konfirmasi diterima", supaya popup terbuka ulang tepat di bagian ulasan.
          key={`${detail.kode_pesanan}-${sp.diterima ?? ""}-${sp.gagal ?? ""}`}
          urlTutup={urlTutup}
          judul={
            <>
              Detail {detail.kode_pesanan}
              <Badge status={detail.status_pesanan}>{LABEL_STATUS_PESANAN[detail.status_pesanan]}</Badge>
            </>
          }
          keterangan={
            <>
              Dipesan {formatTanggal(detail.tanggal_pesanan)}. Pembayaran: {LABEL_STATUS_PEMBAYARAN[detail.status_pembayaran]}
              {detail.metode_pembayaran ? ` (${LABEL_METODE_PEMBAYARAN[detail.metode_pembayaran]})` : ""}
            </>
          }
          aksi={
            <>
              {detail.status_pesanan === "menunggu_pembayaran" && (
                <Link href={`/pembayaran/${detail.kode_pesanan}`} className="btn-accent btn-sm">
                  {tagihanTerbuka(detail) ? "Lanjutkan pembayaran" : "Bayar sekarang"}
                </Link>
              )}
              <BatalkanPesanan p={detail} />
              {detail.status_pembayaran === "lunas" && (
                <Link href={`/invoice/${detail.kode_pesanan}`} className="btn-outline btn-sm"><Icon name="struk" className="h-4 w-4" /> Lihat invoice</Link>
              )}
            </>
          }
        >

          {danaBermasalah.map((d) => (
            <div key={d.id} className="mt-4">
              <Notice tone={d.ditangani_pada ? "info" : "peringatan"}>
                Kami menerima pembayaran {formatRupiah(d.jumlah)} pada {formatTanggal(d.diterima_pada, true)}
                {d.alasan === "ganda" ? ", padahal pesanan ini sudah lunas (dibayar dua kali)." : " setelah pesanan ini dibatalkan."}{" "}
                {d.ditangani_pada
                  ? `Dana tersebut sudah dikembalikan pada ${formatTanggal(d.ditangani_pada, true)}.`
                  : "Dana tersebut akan dikembalikan oleh admin. Hubungi kami bila ada pertanyaan."}
              </Notice>
            </div>
          ))}

          {sp.diterima === "1" && (
            <div className="mt-4"><Notice tone="sukses">Terima kasih, pesanan sudah dikonfirmasi diterima dan berstatus selesai.</Notice></div>
          )}
          {sp.gagal === "diterima" && (
            <div className="mt-4"><Notice tone="bahaya">Konfirmasi hanya dapat dilakukan untuk pesanan pengantaran yang berstatus Dikirim.</Notice></div>
          )}

          <TahapanPesanan metode={detail.metode_pengiriman} status={detail.status_pesanan} />

          <div className="pita-status mt-5" data-nada={nadaStatus(detail.status_pesanan)}>
            <span className="pita-status-ikon" aria-hidden>
              <Icon
                name={
                  detail.status_pesanan === "selesai" ? "centang"
                  : detail.status_pesanan === "dikirim" ? "truk"
                  : detail.status_pesanan === "siap_diambil" ? "toko"
                  : detail.status_pesanan === "menunggu_pembayaran" ? "jam"
                  : detail.status_pesanan === "dibatalkan" ? "tutup"
                  : "paket"
                }
                className="h-5 w-5"
              />
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{LABEL_STATUS_PESANAN[detail.status_pesanan]}</p>
              <p className="mt-0.5 opacity-90">{keteranganStatusPelanggan(detail)}</p>
              {perusahaan && (
                <p className="mt-1 opacity-80">
                  Lokasi pengambilan: {perusahaan.alamat}
                  {perusahaan.no_telepon ? ` • Telepon ${perusahaan.no_telepon}` : ""}
                </p>
              )}
            </div>
          </div>

          {detail.status_pesanan === "dikirim" && detail.metode_pengiriman === "pengantaran" && (
            <form id="konfirmasi" action={konfirmasiDiterima} className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-madu-300 bg-madu-100/40 p-4">
              <input type="hidden" name="kode" value={detail.kode_pesanan} />
              <p className="flex-1 text-sm">
                Barang sudah sampai di alamat Anda? Konfirmasi agar pesanan selesai dan Anda dapat memberi ulasan.
              </p>
              <TombolKonfirmasi
                className="btn-accent btn-sm"
                nada="sukses"
                judul={`Pesanan ${detail.kode_pesanan} sudah Anda terima?`}
                pesan="Pastikan semua barang sudah sampai dalam kondisi baik. Setelah dikonfirmasi, pesanan dinyatakan selesai dan Anda dapat memberi ulasan."
                labelYa="Ya, sudah diterima"
                labelTidak="Belum"
              >
                <Icon name="centang" className="h-4 w-4" /> Pesanan sudah diterima
              </TombolKonfirmasi>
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
                {LABEL_PENGIRIMAN[detail.metode_pengiriman]}{detail.layanan_pengiriman ? `, ${detail.layanan_pengiriman}` : ""}
              </p>
              {detail.alamat_pengiriman ? (
                <p className="mt-1 text-stone-600">
                  {detail.nama_penerima ? `${detail.nama_penerima} • ` : ""}{detail.alamat_pengiriman}, {detail.kode_pos}
                </p>
              ) : null}
              {detail.metode_pengiriman === "pengantaran" && kantor?.alamat ? (
                <p className="mt-1 text-xs text-stone-500">Dikirim dari kantor Jati Kembang: {kantor.alamat}</p>
              ) : null}
              {detail.alamat_pengiriman ? null : (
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

          <div id="ulasan" className="mt-6 border-t border-kayu-100 pt-5">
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
                    <div key={i.id_produk} className="muncul flex gap-3 rounded-2xl border border-green-200 bg-green-50 p-4 text-sm">
                      <ProductImage produk={i} className="w-16 shrink-0 self-start rounded-lg" width={80} height={60} />
                      <div>
                        <p className="font-semibold">{i.nama_produk}</p>
                        <p className="mt-1"><Stars value={u.rating} /> <span className="text-xs text-stone-500">{formatTanggal(u.tanggal_ulasan)}</span></p>
                        <p className="mt-1">{teksUlasan(u.komentar)}</p>
                        <Link href={`/produk/${i.slug}#ulasan`} className="link mt-2 inline-block text-xs">Lihat di halaman produk</Link>
                      </div>
                    </div>
                  ) : (
                    <ActionForm key={i.id_produk} action={kirimUlasan} className="kartu-ulasan space-y-3 rounded-2xl border border-kayu-100 bg-white p-4 sm:p-5">
                      <div className="flex items-center gap-3">
                        <ProductImage produk={i} className="w-16 shrink-0 rounded-lg" width={80} height={60} />
                        <p className="font-semibold">{i.nama_produk}</p>
                      </div>
                      <input type="hidden" name="id_pesanan" value={detail.id_pesanan} />
                      <input type="hidden" name="id_produk" value={i.id_produk} />
                      <RatingInput />
                      <FieldError name="rating" />
                      <div>
                        <KomentarUlasan id={`komentar-${i.id_produk}`} />
                        <FieldError name="komentar" />
                      </div>
                      <SubmitButton className="btn-dark btn-sm">Kirim ulasan</SubmitButton>
                    </ActionForm>
                  );
                })}
              </div>
            )}
          </div>
        </PopupDetail>
      )}
    </div>
  );
}
