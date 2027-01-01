import Image from "next/image";
import Link from "next/link";
import { getKategoriList, getPengaturan } from "@/lib/data";

export default async function Footer() {
  const [pengaturan, kategori] = await Promise.all([getPengaturan(), getKategoriList()]);
  // Di HP dan tablet tiap tautan diberi tinggi minimal agar mudah diketuk; jarak antarbaris tetap sama.
  const tautan = "garis-tumbuh inline-block min-w-6 py-1 text-kayu-200 hover:text-white lg:py-0";
  return (
    <footer className="no-print wood-grain mt-16 bg-kayu-950 text-kayu-100">
      <div className="kaki-grid container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kaki-merek">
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
          <ul className="mt-2 text-sm lg:mt-3 lg:space-y-2">
            {kategori.map((k) => (
              <li key={k.id_kategori}>
                <Link prefetch={false} href={`/kategori/${k.slug}`} className={tautan}>{k.nama_kategori}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Belanja">
          <p className="font-display font-bold text-madu-300">Belanja</p>
          <ul className="mt-2 text-sm lg:mt-3 lg:space-y-2">
            <li><Link prefetch={false} href="/katalog" className={tautan}>Katalog produk</Link></li>
            <li><Link prefetch={false} href="/keranjang" className={tautan}>Keranjang</Link></li>
            <li><Link prefetch={false} href="/pesanan-saya" className={tautan}>Pesanan saya</Link></li>
            <li><Link prefetch={false} href="/akun" className={tautan}>Akun saya</Link></li>
          </ul>
        </nav>
        <nav aria-label="Bantuan">
          <p className="font-display font-bold text-madu-300">Bantuan</p>
          <ul className="mt-2 text-sm lg:mt-3 lg:space-y-2">
            <li><Link prefetch={false} href="/tentang-kontak" className={tautan}>Tentang &amp; kontak</Link></li>
            <li><Link prefetch={false} href="/tentang-kontak#tanya" className={tautan}>Pesanan khusus / job order</Link></li>
            <li><Link prefetch={false} href="/#cara-belanja" className={tautan}>Cara belanja</Link></li>
            <li><Link prefetch={false} href="/ulasan" className={tautan}>Ulasan pelanggan</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-xs text-kayu-300">
        <div className="container-page flex justify-center sm:justify-start">
          <p>
            © {new Date().getFullYear()} {pengaturan.nama_website} ·{" "}
            <Link prefetch={false} href="/kebijakan-privasi" className="underline-offset-2 hover:text-white hover:underline">Kebijakan privasi</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
