import Image from "next/image";
import Link from "next/link";
import { getKategoriList, getPengaturan } from "@/lib/data";

export default async function Footer() {
  const [pengaturan, kategori] = await Promise.all([getPengaturan(), getKategoriList()]);
  const tautan = "garis-tumbuh text-kayu-200 hover:text-white";
  return (
    <footer className="no-print wood-grain mt-16 bg-kayu-950 text-kayu-100">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="flex items-center gap-3 font-display text-2xl font-semibold text-white">
            <Image src="/brand/logo-terang.png" alt="" width={40} height={40} className="h-10 w-10" />
            {pengaturan.nama_website}
          </p>
          {pengaturan.informasi_footer && <p className="mt-2 text-sm text-kayu-200">{pengaturan.informasi_footer}</p>}
          {pengaturan.alamat && (
            <p className="mt-4 text-sm text-kayu-200">
              {pengaturan.alamat}
            </p>
          )}
          {pengaturan.kontak && <p className="mt-2 whitespace-pre-line text-sm text-kayu-200">{pengaturan.kontak}</p>}
        </div>
        <nav aria-label="Kategori produk">
          <p className="font-display font-bold text-madu-300">Kategori</p>
          <ul className="mt-3 space-y-2 text-sm">
            {kategori.map((k) => (
              <li key={k.id_kategori}>
                <Link href={`/kategori/${k.slug}`} className={tautan}>{k.nama_kategori}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Belanja">
          <p className="font-display font-bold text-madu-300">Belanja</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/katalog" className={tautan}>Katalog produk</Link></li>
            <li><Link href="/keranjang" className={tautan}>Keranjang</Link></li>
            <li><Link href="/pesanan-saya" className={tautan}>Pesanan saya</Link></li>
            <li><Link href="/akun" className={tautan}>Akun saya</Link></li>
          </ul>
        </nav>
        <nav aria-label="Bantuan">
          <p className="font-display font-bold text-madu-300">Bantuan</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/tentang-kontak" className={tautan}>Tentang &amp; kontak</Link></li>
            <li><Link href="/tentang-kontak#tanya" className={tautan}>Pesanan khusus / job order</Link></li>
            <li><Link href="/#cara-belanja" className={tautan}>Cara belanja</Link></li>
            <li><Link href="/ulasan" className={tautan}>Ulasan pelanggan</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-xs text-kayu-300">
        <div className="container-page flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p>© {new Date().getFullYear()} {pengaturan.nama_website}</p>
          <Link href="/staf/login" rel="nofollow" className="garis-tumbuh hover:text-white">Login staf (admin &amp; owner)</Link>
        </div>
      </div>
    </footer>
  );
}
