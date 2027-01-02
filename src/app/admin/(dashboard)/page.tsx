import Link from "next/link";
import { Suspense } from "react";
import { CatatanHarianRingkas } from "@/components/panel/CatatanHarian";
import { DataGoogleMemuat, DataGoogleRingkas } from "@/components/panel/DataGoogle";
import { GoogleLangsung } from "@/components/panel/GoogleLangsung";
import { AktivitasTerbaru } from "@/components/panel/AktivitasTerbaru";
import { PitaSapaan } from "@/components/panel/PitaSapaan";
import { requireStaff } from "@/lib/auth";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Badge, EmptyState, Notice } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import { aktivitasTerbaru } from "@/lib/statistik";
import {
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PESANAN,
  langkahBerikutnya,
  type MetodePembayaran,
  type MetodePengiriman,
  type StatusPembayaran,
  type StatusPesanan,
} from "@/lib/pesanan";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const staf = await requireStaff();
  return { title: { absolute: staf.role === "superadmin" ? "Dashboard operasional | Superadmin Jati Kembang" : "Dashboard | Admin Jati Kembang" } };
}

// Wireframe A02 (Gambar 3.35) — ringkasan operasional dan pesanan yang perlu tindak lanjut.
export default async function DashboardAdminPage({ searchParams }: { searchParams: Promise<{ akses?: string }> }) {
  const { akses } = await searchParams;
  await requireStaff();
  const ringkas = await queryOne<{
    menunggu_bayar: number;
    verifikasi: number;
    perlu_diproses: number;
    siap_diambil: number;
    dikirim: number;
    selesai: number;
    produk: number;
    pertanyaan: number;
  }>(`SELECT
      (SELECT COUNT(*) FROM pesanan WHERE status_pesanan = 'menunggu_pembayaran') AS menunggu_bayar,
      (SELECT COUNT(*) FROM pembayaran WHERE status_pembayaran = 'menunggu_verifikasi') AS verifikasi,
      (SELECT COUNT(*) FROM pesanan WHERE status_pesanan IN ('dibayar','disiapkan')) AS perlu_diproses,
      (SELECT COUNT(*) FROM pesanan WHERE status_pesanan = 'siap_diambil') AS siap_diambil,
      (SELECT COUNT(*) FROM pesanan WHERE status_pesanan = 'dikirim') AS dikirim,
      (SELECT COUNT(*) FROM pesanan WHERE status_pesanan = 'selesai') AS selesai,
      (SELECT COUNT(*) FROM produk) AS produk,
      (SELECT COUNT(*) FROM pertanyaan WHERE sudah_ditanggapi = 0) AS pertanyaan`);

  const perluTindakan = await query<{
    id_pesanan: number;
    kode_pesanan: string;
    nama: string;
    total_harga: number;
    status_pesanan: StatusPesanan;
    status_pembayaran: StatusPembayaran;
    metode_pengiriman: MetodePengiriman;
    metode_pembayaran: MetodePembayaran | null;
  }>(
    `SELECT p.id_pesanan, p.kode_pesanan, u.nama, p.total_harga, p.status_pesanan, pb.status_pembayaran, p.metode_pengiriman, pb.metode_pembayaran
     FROM pesanan p JOIN "user" u ON u.id_user = p.id_user JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     WHERE pb.status_pembayaran = 'menunggu_verifikasi' OR p.status_pesanan IN ('dibayar','disiapkan','siap_diambil','dikirim')
     ORDER BY (pb.status_pembayaran = 'menunggu_verifikasi') DESC, (p.status_pesanan IN ('dibayar','disiapkan')) DESC, p.id_pesanan LIMIT 8`,
  );

  const danaBermasalah = await query<{ id_pesanan: number; kode_pesanan: string; jumlah: number }>(
    `SELECT pm.id_pesanan, p.kode_pesanan, pm.jumlah FROM pembayaran_bermasalah pm
     JOIN pesanan p ON p.id_pesanan = pm.id_pesanan WHERE pm.ditangani_pada IS NULL ORDER BY pm.id`,
  );

  const aktivitas = await aktivitasTerbaru(10);

  const terbaru = await query<{
    id_pesanan: number;
    kode_pesanan: string;
    tanggal_pesanan: Date;
    nama: string;
    metode_pengiriman: MetodePengiriman;
    total_harga: number;
    status_pesanan: StatusPesanan;
  }>(
    `SELECT p.id_pesanan, p.kode_pesanan, p.tanggal_pesanan, u.nama, p.metode_pengiriman, p.total_harga, p.status_pesanan
     FROM pesanan p JOIN "user" u ON u.id_user = p.id_user ORDER BY p.id_pesanan DESC LIMIT 8`,
  );

  // Urut mengikuti perjalanan pesanan. [label, jumlah, tautan, perlu tindakan admin bila > 0]
  const alur: [string, number, string, boolean][] = [
    ["Menunggu pembayaran", Number(ringkas?.menunggu_bayar ?? 0), "/admin/pesanan?status=menunggu_pembayaran", false],
    ["Perlu verifikasi transfer", Number(ringkas?.verifikasi ?? 0), "/admin/pesanan?bayar=menunggu_verifikasi", true],
    ["Dibayar / disiapkan", Number(ringkas?.perlu_diproses ?? 0), "/admin/pesanan?status=diproses", true],
    ["Siap diambil (pickup)", Number(ringkas?.siap_diambil ?? 0), "/admin/pesanan?status=siap_diambil", false],
    ["Sedang dikirim", Number(ringkas?.dikirim ?? 0), "/admin/pesanan?status=dikirim", false],
    ["Pesanan selesai", Number(ringkas?.selesai ?? 0), "/admin/pesanan?status=selesai", false],
  ];

  const nVerifikasi = Number(ringkas?.verifikasi ?? 0);
  const nSiapkan = Number(ringkas?.perlu_diproses ?? 0);
  const nTanya = Number(ringkas?.pertanyaan ?? 0);
  const tugas = [
    nVerifikasi > 0 && `${nVerifikasi} bukti transfer perlu diperiksa`,
    nSiapkan > 0 && `${nSiapkan} pesanan lunas perlu disiapkan`,
    nTanya > 0 && `${nTanya} pesanan khusus perlu ditanggapi`,
  ].filter(Boolean) as string[];
  const inti = tugas.length
    ? `Hari ini: ${tugas.length > 1 ? `${tugas.slice(0, -1).join(", ")} dan ${tugas.at(-1)}` : tugas[0]}.`
    : "Semua pesanan sudah ditangani. Tidak ada yang menunggu tindakan.";

  return (
    <div className="space-y-8">
      {akses === "owner" && (
        <Notice tone="peringatan">Menu tersebut khusus superadmin (owner). Akun admin hanya dapat membuka menu operasional di panel ini.</Notice>
      )}
      {danaBermasalah.length > 0 && (
        <Notice tone="bahaya">
          <strong>Ada {danaBermasalah.length} pembayaran yang perlu dikembalikan ke pelanggan</strong> (dibayar dua kali atau setelah
          pesanan dibatalkan):{" "}
          {danaBermasalah.map((d, i) => (
            <span key={`${d.id_pesanan}-${i}`}>
              {i > 0 && ", "}
              <Link href={`/admin/pesanan/${d.id_pesanan}`} className="font-semibold underline">{d.kode_pesanan}</Link> ({formatRupiah(d.jumlah)})
            </span>
          ))}
        </Notice>
      )}
      <PitaSapaan
        judul="Dashboard operasional"
        inti={inti}
        keterangan={<>Data per pukul {new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date())} WIB</>}
        aksi={
          <>
            <Link href="/admin/produk/tambah" className="btn-light">Tambah produk</Link>
            <Link href="/admin/pesanan" className="btn-accent">Lihat daftar pesanan</Link>
          </>
        }
      />

      <section aria-label="Ringkasan status pesanan" className="card overflow-hidden">
        <ol className="grid grid-cols-2 gap-px bg-kayu-100 sm:grid-cols-3 xl:grid-cols-6">
          {alur.map(([label, n, href, perlu]) => (
            <li key={label} className="flex bg-white">
              <Link href={href} className={`flex-1 px-5 py-4 transition-colors ${perlu && n > 0 ? "bg-madu-100/60 hover:bg-madu-100" : "hover:bg-kayu-50"}`}>
                <span className={`block text-3xl leading-none font-semibold ${n === 0 ? "text-stone-500" : "text-kayu-950"}`}>{n}</span>
                <span className="mt-2 block text-xs leading-snug text-stone-600">{label}</span>
                {perlu && n > 0 && <span className="mt-1 block text-xs font-semibold text-kayu-800">Perlu ditangani</span>}
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <GoogleLangsung />
      <Suspense fallback={<DataGoogleMemuat />}>
        <DataGoogleRingkas hrefLengkap="/admin/seo" />
      </Suspense>
      <Suspense fallback={null}>
        <CatatanHarianRingkas hrefLengkap="/admin/seo" />
      </Suspense>

      {/* Laptop/PC: pekerjaan di kiri, aktivitas di kanan. HP: berurutan ke bawah. */}
      <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] xl:gap-6">
        <div className="min-w-0 space-y-8">
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-kayu-100 px-5 py-4">
              <div>
                <h2 className="h-section">Perlu tindak lanjut</h2>
                <p className="text-xs text-stone-500">Pembayaran yang perlu dicek dan pesanan yang sedang berjalan.</p>
              </div>
              {perluTindakan.length > 0 && <span className="rounded-full bg-madu-100 px-2.5 py-0.5 text-xs font-semibold text-kayu-800">{perluTindakan.length} pesanan</span>}
            </div>
            {perluTindakan.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-6 text-sm text-stone-600">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald-50 text-emerald-700"><Icon name="centang" className="h-5 w-5" aria-hidden /></span>
                Tidak ada pesanan yang perlu diproses.
              </div>
            ) : (
              <ul className="divide-y divide-kayu-100">
                {perluTindakan.map((p) => {
                  const langkah = langkahBerikutnya(p);
                  return (
                    <li key={p.id_pesanan} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-kayu-50/60">
                      <div className="min-w-0 flex-1 text-sm">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-kayu-950">{p.kode_pesanan}</span>
                          <span className="text-stone-500">{p.nama}</span>
                          {p.status_pembayaran === "menunggu_verifikasi" ? (
                            <Badge status="menunggu_verifikasi">Perlu verifikasi pembayaran</Badge>
                          ) : (
                            <Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-600">
                          <span className={`font-semibold ${langkah.giliran === "admin" ? "text-madu-600" : ""}`}>
                            {langkah.giliran === "admin" ? "Giliran admin: " : "Menunggu pelanggan: "}
                          </span>
                          {langkah.teks}
                        </p>
                      </div>
                      <span className="tabular text-sm font-semibold text-kayu-900">{formatRupiah(p.total_harga)}</span>
                      <Link href={`/admin/pesanan/${p.id_pesanan}`} className="btn-outline btn-sm">Buka detail</Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="h-section">Pesanan terbaru</h2>
            {terbaru.length === 0 ? (
              <div className="mt-3">
                <EmptyState title="Belum ada pesanan masuk" icon="keranjang">
                  Pesanan dari pelanggan akan tampil di sini setelah mereka checkout.{" "}
                  <Link href="/" className="link">Lihat website</Link>
                </EmptyState>
              </div>
            ) : (
              <div className="table-wrap mt-3 bg-white">
                <table className="table tabel-hp">
                  <thead><tr><th>ID pesanan</th><th>Pelanggan</th><th className="text-right">Total</th><th>Status</th><th className="text-right">Aksi</th></tr></thead>
                  <tbody>
                    {terbaru.map((p) => (
                      <tr key={p.id_pesanan}>
                        <td className="align-middle"><span className="font-semibold text-kayu-950">{p.kode_pesanan}</span><span className="block text-xs text-stone-500">{formatTanggal(p.tanggal_pesanan)}</span></td>
                        <td className="ujung align-middle">{p.nama}<span className="block text-xs text-stone-500">{LABEL_PENGIRIMAN[p.metode_pengiriman]}</span></td>
                        <td className="text-right align-middle font-semibold whitespace-nowrap">{formatRupiah(p.total_harga)}</td>
                        <td className="ujung align-middle"><Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge></td>
                        <td className="ujung penuh text-right align-middle"><Link href={`/admin/pesanan/${p.id_pesanan}`} className="btn-outline btn-sm">Detail</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

        </div>
        <AktivitasTerbaru data={aktivitas} />
      </div>

      <section aria-labelledby="judul-pintasan">
        <h2 id="judul-pintasan" className="h-section">Pintasan</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              ["/admin/produk", "paket", "Produk", `${ringkas?.produk ?? 0} produk di katalog`],
              ["/admin/pertanyaan", "chat", "Pesanan khusus", `${ringkas?.pertanyaan ?? 0} perlu ditanggapi`],
              ["/admin/kategori", "tag", "Kelola kategori", "Kelompok produk di katalog"],
              ["/admin/seo", "cari", "Kelola konten SEO", "Judul, deskripsi, dan kata kunci"],
            ] as [string, IconName, string, string][]
          ).map(([href, ikon, judul, ket]) => (
            <li key={href}>
              <Link href={href} className="card group flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:border-kayu-300">
                <span className="kpi-ikon"><Icon name={ikon} className="h-[18px] w-[18px]" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-kayu-950">{judul}</span>
                  <span className="block truncate text-xs text-stone-500">{ket}</span>
                </span>
                <Icon name="panah" className="h-4 w-4 text-kayu-300 transition group-hover:translate-x-0.5 group-hover:text-kayu-700" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
