import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-24 text-center">
      <p className="text-sm font-semibold text-kayu-700">404</p>
      <h1 className="mt-2 text-2xl font-bold">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-stone-600">Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link href="/" className="btn-primary">Ke beranda</Link>
        <Link href="/katalog" className="btn-outline">Lihat katalog</Link>
      </div>
    </div>
  );
}
