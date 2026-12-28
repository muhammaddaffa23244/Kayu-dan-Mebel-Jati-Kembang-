import Link from "next/link";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/ui/Ui";
import { getPengaturan, getPerusahaan } from "@/lib/data";

/*
 * [TAMBAHAN] Kebijakan privasi. Wajib untuk aplikasi "Masuk dengan Google" yang dipublikasikan.
 * Isinya hanya data yang benar-benar dikumpulkan website ini. Halaman tidak diindeks (noindex)
 * dan tidak masuk sitemap agar tidak memengaruhi pengujian SEO.
 */
export const metadata: Metadata = {
  title: "Kebijakan privasi",
  description: "Data apa saja yang dikumpulkan website Jati Kembang, untuk apa, dan cara menghubungi kami.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/kebijakan-privasi" },
};

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold text-kayu-950">{judul}</h2>
      <div className="mt-2 space-y-2 text-stone-700">{children}</div>
    </section>
  );
}

export default async function KebijakanPrivasiPage() {
  const [perusahaan, pengaturan] = await Promise.all([getPerusahaan(), getPengaturan()]);
  const nama = perusahaan?.nama_perusahaan ?? pengaturan.nama_website ?? "Jati Kembang";
  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Kebijakan privasi" }]} />
      <article className="max-w-3xl">
        <h1 className="h-page">Kebijakan privasi</h1>
        <p className="mt-2 text-stone-600">Berlaku sejak 28 Desember 2026 untuk website {nama}.</p>

        <Bagian judul="Data yang kami kumpulkan">
          <ul className="list-disc space-y-1.5 pl-5">
            <li><b>Akun pelanggan:</b> nama, email, nomor HP, alamat, dan kode pos. Password disimpan dalam bentuk acak (hash), bukan teks asli.</li>
            <li><b>Masuk dengan Google:</b> nama, alamat email, dan foto profil akun Google Anda. Kami tidak menerima password Google Anda.</li>
            <li><b>Pesanan:</b> produk yang dibeli, alamat pengantaran atau pilihan ambil sendiri, dan status pembayaran.</li>
            <li><b>Pembayaran:</b> pembayaran online diproses oleh DOKU. Data kartu, rekening, atau dompet digital Anda dimasukkan di halaman DOKU, bukan di website ini. Untuk transfer manual, kami menyimpan foto bukti transfer yang Anda unggah.</li>
            <li><b>Ulasan dan pertanyaan:</b> nama, email, nomor HP, dan isi pesan yang Anda kirim lewat formulir pesanan khusus, serta ulasan produk.</li>
            <li><b>Statistik kunjungan:</b> Google Analytics mencatat halaman yang dibuka, perkiraan lokasi (kota/negara), dan jenis perangkat, tanpa nama atau email Anda.</li>
          </ul>
        </Bagian>

        <Bagian judul="Untuk apa data dipakai">
          <p>Data dipakai untuk membuat akun, memproses dan mengantar pesanan, mengonfirmasi pembayaran, membalas pertanyaan, dan memahami halaman mana yang paling sering dilihat agar website lebih mudah dipakai. Kami tidak menjual data Anda.</p>
        </Bagian>

        <Bagian judul="Cookie">
          <p>Website memakai cookie untuk menjaga Anda tetap masuk, menyimpan keranjang, dan untuk Google Analytics. Cookie dapat dihapus kapan saja dari pengaturan browser.</p>
        </Bagian>

        <Bagian judul="Siapa saja yang menerima data">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Admin dan pemilik {nama}, untuk mengelola pesanan.</li>
            <li>DOKU, untuk memproses pembayaran online.</li>
            <li>Google, untuk Masuk dengan Google dan statistik kunjungan.</li>
            <li>Penyedia hosting dan database website, untuk menyimpan data.</li>
          </ul>
        </Bagian>

        <Bagian judul="Hak Anda">
          <p>Anda dapat melihat dan mengubah data akun di halaman <Link href="/akun" className="font-semibold text-kayu-800 underline">Akun saya</Link>. Untuk meminta salinan atau penghapusan data, hubungi kami lewat kontak di bawah. Akses Masuk dengan Google dapat dicabut kapan saja di <a href="https://myaccount.google.com/permissions" className="font-semibold text-kayu-800 underline" rel="noopener noreferrer" target="_blank">pengaturan akun Google</a>.</p>
        </Bagian>

        <Bagian judul="Kontak">
          <p>
            {nama}
            {perusahaan?.alamat && <>, {perusahaan.alamat}</>}
            {perusahaan?.email && <> · Email: <a href={`mailto:${perusahaan.email}`} className="font-semibold text-kayu-800 underline">{perusahaan.email}</a></>}
            {perusahaan?.no_telepon && <> · Telepon/WhatsApp: {perusahaan.no_telepon}</>}
          </p>
          <p>Kontak lengkap ada di halaman <Link href="/tentang-kontak" className="font-semibold text-kayu-800 underline">Tentang &amp; kontak</Link>.</p>
        </Bagian>
      </article>
    </div>
  );
}
