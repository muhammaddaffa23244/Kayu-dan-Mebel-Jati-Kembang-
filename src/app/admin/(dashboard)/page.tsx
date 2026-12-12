import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Badge, EmptyState, Notice } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PESANAN,
  langkahBerikutnya,
  type MetodePembayaran,
  type MetodePengiriman,
  type StatusPembayaran,
  type StatusPesanan,
} from "@/lib/pesanan";

// Wireframe A02 (Gambar 3.35) — ringkasan operasional dan pesanan yang perlu tindak lanjut.
export default async function DashboardAdminPage({ searchParams }: { searchParams: Promise<{ akses?: string }> }) {
  const { akses } = await searchParams;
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

  // Aktivitas pelanggan terbaru — hanya dari waktu yang tercatat (pesanan, pembayaran lunas, ulasan, pertanyaan).
  const aktivitas = await query<{ jenis: "pesanan" | "lunas" | "ulasan" | "pertanyaan"; waktu: Date; nama: string; ref: string; id: number; rating: number | null }>(
    `SELECT * FROM (
       SELECT 'pesanan' AS jenis, p.tanggal_pesanan AS waktu, u.nama, p.kode_pesanan AS ref, p.id_pesanan AS id, NULL::int AS rating
         FROM pesanan p JOIN "user" u ON u.id_user = p.id_user
       UNION ALL
       SELECT 'lunas', pb.tanggal_bayar, u.nama, p.kode_pesanan, p.id_pesanan, NULL
         FROM pembayaran pb JOIN pesanan p ON p.id_pesanan = pb.id_pesanan JOIN "user" u ON u.id_user = p.id_user
         WHERE pb.status_pembayaran = 'lunas' AND pb.tanggal_bayar IS NOT NULL
       UNION ALL
       SELECT 'ulasan', ul.tanggal_ulasan, u.nama, pr.nama_produk, ul.id_pesanan, ul.rating
         FROM ulasan ul JOIN "user" u ON u.id_user = ul.id_user JOIN produk pr ON pr.id_produk = ul.id_produk
       UNION ALL
       SELECT 'pertanyaan', q.dikirim_pada, q.nama, q.kebutuhan, q.id_pertanyaan, NULL FROM pertanyaan q
     ) a ORDER BY waktu DESC LIMIT 10`,
  );
  const AKTIVITAS: Record<(typeof aktivitas)[number]["jenis"], { ikon: IconName; teks: (a: (typeof aktivitas)[number]) => string; href: (a: (typeof aktivitas)[number]) => string }> = {
    pesanan: { ikon: "keranjang", teks: (a) => `${a.nama} membuat pesanan ${a.ref}`, href: (a) => `/admin/pesanan/${a.id}` },
    lunas: { ikon: "centang", teks: (a) => `Pembayaran ${a.ref} dari ${a.nama} lunas`, href: (a) => `/admin/pesanan/${a.id}` },
    ulasan: { ikon: "bintang", teks: (a) => `${a.nama} memberi ulasan ${a.rating}★ untuk ${a.ref}`, href: () => "/admin/ulasan" },
    pertanyaan: { ikon: "chat", teks: (a) => `${a.nama} bertanya: ${a.ref}`, href: () => "/admin/pertanyaan" },
  };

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

  const kartu: [string, number, string][] = [
    ["Menunggu pembayaran", ringkas?.menunggu_bayar ?? 0, "/admin/pesanan?status=menunggu_pembayaran"],
    ["Perlu verifikasi transfer", ringkas?.verifikasi ?? 0, "/admin/pesanan?bayar=menunggu_verifikasi"],
    ["Dibayar / disiapkan", ringkas?.perlu_diproses ?? 0, "/admin/pesanan?status=diproses"],
    ["Siap diambil (pickup)", ringkas?.siap_diambil ?? 0, "/admin/pesanan?status=siap_diambil"],
    ["Sedang dikirim", ringkas?.dikirim ?? 0, "/admin/pesanan?status=dikirim"],
    ["Pesanan selesai", ringkas?.selesai ?? 0, "/admin/pesanan?status=selesai"],
  ];

  return (
    <div className="space-y-8">
      {akses === "owner" && (
        <Notice tone="peringatan">Menu tersebut khusus superadmin (owner). Akun admin hanya dapat membuka menu operasional di panel ini.</Notice>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h-page">Dashboard operasional</h1>
          <p className="text-sm text-stone-500">Ringkasan per {formatTanggal(new Date(), true)}</p>
        </div>
        <Link href="/admin/pesanan" className="btn-dark">Lihat daftar pesanan</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kartu.map(([label, n, href]) => (
          <Link key={label} href={href} className="card-pad hover:border-kayu-700">
            <p className="text-xs text-stone-500">{label}</p>
            <p className="mt-1 text-3xl font-bold">{n}</p>
          </Link>
        ))}
      </div>

      <section>
        <h2 className="h-section">Perlu tindak lanjut</h2>
        {perluTindakan.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">Tidak ada pesanan yang perlu diproses.</p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {perluTindakan.map((p) => (
              <li key={p.id_pesanan} className="card-pad flex items-center justify-between gap-3">
                <div className="text-sm">
                  <p className="font-semibold">{p.kode_pesanan} • {p.nama}</p>
                  <p className="text-stone-600">{formatRupiah(p.total_harga)}</p>
                  <p className="mt-1 text-xs text-stone-600">
                    <span className="font-semibold">{langkahBerikutnya(p).giliran === "admin" ? "Giliran admin: " : "Menunggu pelanggan: "}</span>
                    {langkahBerikutnya(p).teks}
                  </p>
                  <div className="mt-1">
                    {p.status_pembayaran === "menunggu_verifikasi" ? (
                      <Badge status="menunggu_verifikasi">Perlu verifikasi pembayaran</Badge>
                    ) : (
                      <Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge>
                    )}
                  </div>
                </div>
                <Link href={`/admin/pesanan/${p.id_pesanan}`} className="btn-outline btn-sm">Buka detail</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="judul-aktivitas">
        <h2 id="judul-aktivitas" className="h-section">Aktivitas pelanggan terbaru</h2>
        {aktivitas.length === 0 ? (
          <p className="mt-2 text-sm text-stone-600">Belum ada aktivitas pelanggan.</p>
        ) : (
          <ul className="card mt-3 divide-y divide-kayu-100">
            {aktivitas.map((a, i) => {
              const j = AKTIVITAS[a.jenis];
              return (
                <li key={`${a.jenis}-${a.id}-${i}`}>
                  <Link href={j.href(a)} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-kayu-50">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-kayu-100 text-kayu-800">
                      <Icon name={j.ikon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-kayu-950">{j.teks(a)}</span>
                    <span className="shrink-0 text-xs text-stone-500">{formatTanggal(a.waktu, true)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="h-section">Pesanan terbaru</h2>
        {terbaru.length === 0 ? (
          <div className="mt-3"><EmptyState title="Belum ada pesanan masuk." /></div>
        ) : (
          <div className="table-wrap mt-3 bg-white">
            <table className="table">
              <thead><tr><th>ID pesanan</th><th>Tanggal</th><th>Pelanggan</th><th>Metode</th><th>Total</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {terbaru.map((p) => (
                  <tr key={p.id_pesanan}>
                    <td>{p.kode_pesanan}</td>
                    <td>{formatTanggal(p.tanggal_pesanan)}</td>
                    <td>{p.nama}</td>
                    <td>{LABEL_PENGIRIMAN[p.metode_pengiriman]}</td>
                    <td>{formatRupiah(p.total_harga)}</td>
                    <td><Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge></td>
                    <td><Link href={`/admin/pesanan/${p.id_pesanan}`} className="link">Detail</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/produk/tambah" className="btn-outline">Tambah produk</Link>
        <Link href="/admin/kategori" className="btn-outline">Kelola kategori</Link>
        <Link href="/admin/seo" className="btn-outline">Kelola konten SEO</Link>
        <Link href="/admin/pertanyaan" className="btn-outline">Pertanyaan pesanan ({ringkas?.pertanyaan ?? 0} baru)</Link>
        <Link href="/admin/ulasan" className="btn-outline">Ulasan pelanggan</Link>
      </div>
    </div>
  );
}
