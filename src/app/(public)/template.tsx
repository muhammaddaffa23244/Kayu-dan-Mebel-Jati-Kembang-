/**
 * Dipasang ulang setiap pindah halaman, sehingga isi halaman baru masuk dengan transisi halus
 * (memudar + bergeser sedikit) alih-alih muncul mendadak. Mulai dari opacity 0.5, bukan 0,
 * agar konten utama tetap langsung terhitung tampil oleh Google (LCP).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="halaman-masuk">{children}</div>;
}
