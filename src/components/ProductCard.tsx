import Image from "next/image";
import Link from "next/link";
import { gambarUrl, type Produk } from "@/lib/data";
import { formatRupiah } from "@/lib/format";
import { Icon, ikonKategori } from "@/components/ui/Icon";
import { Stars } from "@/components/ui/Ui";
import { LihatCepat, type DataLihatCepat } from "@/components/LihatCepat";

/** Data pop-up detail produk dari baris produk database. */
export function keDataLihatCepat(produk: Produk): DataLihatCepat {
  return {
    id_produk: produk.id_produk,
    nama_produk: produk.nama_produk,
    slug: produk.slug,
    harga: Number(produk.harga),
    ukuran: produk.ukuran,
    spesifikasi: produk.spesifikasi,
    deskripsi: produk.deskripsi,
    gambar: gambarUrl(produk.gambar),
    alt: produk.alt_gambar || produk.nama_produk,
    nama_kategori: produk.nama_kategori,
    rating_rata: produk.rating_rata === null ? null : Number(produk.rating_rata),
    jumlah_ulasan: Number(produk.jumlah_ulasan),
  };
}

/**
 * Image SEO (Gambar 2.6): nama file deskriptif, atribut alt, ukuran
 * (width/height) eksplisit, dan loading="lazy". Lewat next/image, browser menerima
 * versi WebP selebar yang dibutuhkan layarnya (bukan JPG asli 736 px untuk kartu kecil).
 */
export function ProductImage({
  produk,
  alt,
  className = "",
  width = 600,
  height = 450,
  eager = false,
  sizes,
  quality = 75,
}: {
  produk: Pick<Produk, "gambar" | "nama_produk" | "alt_gambar"> & { slug_kategori?: string };
  alt?: string | null;
  className?: string;
  width?: number;
  height?: number;
  eager?: boolean;
  /** Lebar tampil foto di layar (atribut sizes); bawaan cocok untuk kartu dalam grid 2–4 kolom. */
  sizes?: string;
  /** 90 untuk foto yang tampil besar; 75 cukup untuk foto kecil. */
  quality?: 75 | 90;
}) {
  const src = gambarUrl(produk.gambar);
  if (!src) {
    return (
      <div className={`placeholder-img ${className}`} style={{ aspectRatio: `${width} / ${height}` }}>
        <Icon name={ikonKategori(produk.slug_kategori ?? "")} className={width >= 300 ? "h-10 w-10 opacity-70" : "h-6 w-6 opacity-70"} />
        {width >= 300 && <span>Foto produk belum tersedia</span>}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt || produk.alt_gambar || produk.nama_produk}
      width={width}
      height={height}
      sizes={sizes ?? (width <= 160 ? `${width}px` : "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw")}
      quality={quality}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      className={`bg-stone-100 object-cover ${className}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    />
  );
}

export function ProductCard({
  produk,
  headingLevel = "h3",
  lihatCepat = true,
}: {
  produk: Produk;
  headingLevel?: "h2" | "h3";
  /** Klik kartu membuka pop-up detail produk; halaman produk tetap tertaut untuk mesin pencari dan Ctrl+klik. */
  lihatCepat?: boolean;
}) {
  const Heading = headingLevel;
  const kelasTautan = "after:absolute after:inset-0 hover:text-kayu-700";
  return (
    <article className="card angkat kartu-sorot group flex w-full flex-col p-1.5 hover:border-kayu-200 sm:p-2">
      <div className="relative isolate overflow-hidden rounded-xl">
        <ProductImage produk={produk} className="foto-halus w-full group-hover:scale-[1.05]" />
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-2.5 right-2.5 flex translate-y-2 items-center gap-1 rounded-full bg-kayu-950/85 px-3 py-1.5 text-xs font-semibold text-white opacity-0 ring-1 ring-white/10 transition-[translate,opacity] duration-200 ease-out group-hover:translate-y-0 group-hover:opacity-100"
        >
          {lihatCepat ? "Lihat spesifikasi" : "Lihat detail"} <Icon name="panah" className="h-3.5 w-3.5" />
        </span>
        <Link
          href={`/kategori/${produk.slug_kategori}`}
          prefetch={false}
          className="absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)] truncate rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-kayu-800 shadow-serat-sm ring-1 ring-black/5 transition-colors hover:bg-white sm:left-2.5 sm:top-2.5 sm:text-xs"
        >
          {produk.nama_kategori}
        </Link>
      </div>
      <div className="flex flex-1 flex-col px-1.5 pb-2 pt-3 sm:px-2.5 sm:pb-2.5 sm:pt-3.5">
        <Heading className="text-balance font-display text-lg leading-[1.2] text-kayu-950 sm:text-xl">
          {lihatCepat ? (
            <LihatCepat className={kelasTautan} produk={keDataLihatCepat(produk)}>
              {produk.nama_produk}
            </LihatCepat>
          ) : (
            <Link href={`/produk/${produk.slug}`} prefetch={false} className={kelasTautan}>
              {produk.nama_produk}
            </Link>
          )}
        </Heading>
        {produk.ukuran && (
          <p className="penggaris mt-2" title="Ukuran produk">
            {/^\d/.test(produk.ukuran) ? <span className="sr-only">Ukuran </span> : "Ukuran "}
            {produk.ukuran}
          </p>
        )}
        {produk.jumlah_ulasan > 0 && produk.rating_rata !== null && (
          <p className="mt-1.5 flex items-center gap-1 text-xs text-stone-600">
            <Stars value={Number(produk.rating_rata)} /> ({produk.jumlah_ulasan})
          </p>
        )}
        <p className="mt-auto pt-3 text-base font-bold tabular-nums sm:pt-4 sm:text-lg text-kayu-800 transition-colors group-hover:text-madu-600">{formatRupiah(produk.harga)}</p>
      </div>
    </article>
  );
}
