import Link from "next/link";
import { ChipLink } from "@/components/ui/ChipLink";
import type { Metadata } from "next";
import { Icon } from "@/components/ui/Icon";
import { Breadcrumb, EmptyState, Stars } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatTanggal, namaSingkat, teksUlasan } from "@/lib/format";
import { buildMetadata } from "@/lib/seo";

/*
 * [TAMBAHAN] Halaman ulasan pelanggan: kumpulan seluruh ulasan dari tabel `ulasan`
 * (ulasan hanya bisa dikirim pelanggan setelah pesanannya selesai). Tidak ada ulasan buatan.
 */

// Judul tetap memakai template "… | Jati Kembang" dari layout; buildMetadata menambah Open Graph untuk dibagikan.
export const metadata: Metadata = buildMetadata({
  path: "/ulasan",
  title: "Ulasan pelanggan",
  description: "Ulasan dan rating dari pelanggan Jati Kembang yang telah menyelesaikan pesanan.",
  absoluteTitle: false,
});

type Props = { searchParams: Promise<{ bintang?: string }> };

type Ulasan = {
  id_ulasan: number;
  rating: number;
  komentar: string;
  tanggal_ulasan: Date;
  nama: string;
  nama_produk: string;
  slug: string;
};

export default async function UlasanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const bintang = [1, 2, 3, 4, 5].includes(Number(sp.bintang)) ? Number(sp.bintang) : null;

  const [ringkasan, sebaranBaris, daftar] = await Promise.all([
    queryOne<{ rata: number | null; jumlah: number }>("SELECT AVG(rating) AS rata, COUNT(*) AS jumlah FROM ulasan"),
    query<{ rating: number; n: number }>("SELECT rating, COUNT(*) AS n FROM ulasan GROUP BY rating"),
    query<Ulasan>(
      `SELECT u.id_ulasan, u.rating, u.komentar, u.tanggal_ulasan, us.nama, p.nama_produk, p.slug
       FROM ulasan u
       JOIN "user" us ON us.id_user = u.id_user
       JOIN produk p ON p.id_produk = u.id_produk
       ${bintang ? "WHERE u.rating = ?" : ""}
       ORDER BY u.tanggal_ulasan DESC
       LIMIT 60`,
      bintang ? [bintang] : [],
    ),
  ]);

  const jumlah = Number(ringkasan?.jumlah ?? 0);
  const rata = ringkasan?.rata ? Number(ringkasan.rata) : 0;
  const sebaran = [5, 4, 3, 2, 1].map((r) => ({ r, n: Number(sebaranBaris.find((s) => s.rating === r)?.n ?? 0) }));

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Ulasan" }]} />
      <h1 className="h-page">Ulasan pelanggan</h1>
      <p className="mt-2 max-w-2xl text-stone-600">
        Rating dan cerita dari pembeli kusen, pintu, dan mebel Jati Kembang. Setiap ulasan ditulis setelah pesanannya selesai.
      </p>

      {jumlah === 0 ? (
        <div className="mt-8">
          <EmptyState title="Belum ada ulasan." icon="bintang">
            <p className="mt-1 text-sm text-stone-600">Anda bisa menulis ulasan setelah pesanan Anda selesai.</p>
            <Link href="/katalog" className="btn-accent mt-4">Lihat produk</Link>
          </EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[300px_1fr]">
          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="card p-6 text-center">
              <p className="font-display text-5xl font-bold text-kayu-900">{rata.toFixed(1)}</p>
              <Stars value={rata} className="mt-2 justify-center" />
              <p className="mt-1 text-sm text-stone-500">dari {jumlah} ulasan</p>
              <ul className="mt-5 space-y-1.5 text-sm">
                {sebaran.map(({ r, n }) => (
                  <li key={r}>
                    <Link
                      href={bintang === r ? "/ulasan" : `/ulasan?bintang=${r}`}
                      aria-current={bintang === r ? "true" : undefined}
                      className={`flex items-center gap-2 rounded-lg px-2 py-1 ${bintang === r ? "bg-kayu-100" : "hover:bg-kayu-50"}`}
                    >
                      <span className="w-6 text-right">{r}</span>
                      <Icon name="bintang" className="h-4 w-4 text-madu-500" />
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-kayu-100">
                        <span className="block h-full rounded-full bg-madu-500" style={{ width: `${(n / jumlah) * 100}%` }} />
                      </span>
                      <span className="w-6 text-right text-stone-500">{n}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5 text-sm text-stone-600">
              <p className="flex items-center gap-2 font-semibold text-kayu-950"><Icon name="perisai" className="h-5 w-5 text-madu-600" /> Ulasan terverifikasi</p>
              <p className="mt-1">Hanya pelanggan dengan pesanan berstatus selesai yang dapat menulis ulasan.</p>
            </div>
          </aside>

          <section aria-label="Daftar ulasan">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <ChipLink href="/ulasan" aktif={bintang === null}>Semua</ChipLink>
              {[5, 4, 3, 2, 1].map((r) => (
                <ChipLink key={r} href={`/ulasan?bintang=${r}`} aktif={bintang === r}>
                  {r} bintang
                </ChipLink>
              ))}
            </div>

            {daftar.length === 0 ? (
              <p className="mt-6 text-stone-600">Belum ada ulasan dengan {bintang} bintang.</p>
            ) : (
              <ul className="mt-5 grid gap-4 md:grid-cols-2">
                {daftar.map((u) => (
                  <li key={u.id_ulasan} className="card flex flex-col p-5">
                    <div className="flex items-center gap-3">
                      <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-kayu-100 font-bold text-kayu-800">
                        {u.nama.trim()[0]?.toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">{namaSingkat(u.nama)}</p>
                        <p className="text-xs text-stone-500">{formatTanggal(u.tanggal_ulasan)}</p>
                      </div>
                      <Stars value={u.rating} className="ml-auto" />
                    </div>
                    <p className="mt-3 flex-1 text-stone-700">{teksUlasan(u.komentar)}</p>
                    <Link href={`/produk/${u.slug}`} prefetch={false} className="mt-4 inline-flex items-center gap-1.5 self-start rounded-full bg-kayu-50 px-3 py-1 text-xs font-semibold text-kayu-800 hover:bg-kayu-100">
                      <Icon name="paket" className="h-3.5 w-3.5" /> {u.nama_produk}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
