/**
 * Gaya tombol "silikon" (empuk, mengilap ala iPhone) dan tombol kaca.
 *
 * Panel admin, superadmin, dan halaman login staf memakainya langsung.
 * Halaman pelanggan baru memakainya mulai 14 Januari 2027 00.00 WIB, bersamaan dengan publikasi SEO,
 * supaya data periode "sebelum SEO" (28 Des 2026 – 13 Jan 2027) diukur dengan tampilan yang sama.
 * Kartu sorot dan animasi beranda ikut aturan yang sama (keduanya hanya aktif di dalam .gaya-silikon).
 * Untuk melihatnya lebih awal di komputer sendiri: jalankan website dengan PRATINJAU_TOMBOL=1.
 */
export const MULAI_TOMBOL_BARU_PUBLIK = Date.parse("2027-01-14T00:00:00+07:00");

export const KELAS_GAYA_TOMBOL = "gaya-silikon";

export function tombolBaruPublikAktif(sekarang: number = Date.now()): boolean {
  return sekarang >= MULAI_TOMBOL_BARU_PUBLIK || process.env.PRATINJAU_TOMBOL === "1";
}
