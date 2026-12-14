/*
 * Riwayat singkat perusahaan, dari keterangan pemilik usaha:
 * 2004 mulai kulakan kayu, lalu 2007/2008 berdiri sebagai perusahaan Kayu dan Mebel Jati Kembang.
 * Tahun berdiri ditulis apa adanya ("2007/2008") karena tahun pastinya belum dipastikan.
 * Bila ada tambahan cerita yang benar terjadi, cukup tambahkan di PERJALANAN.
 */

export const TAHUN_MULAI = 2004;
export const TAHUN_BERDIRI = "2007/2008";
/** Tahun pertama dari rentang tahun berdiri, untuk menandai lingkar ke-3 & ke-4 pada gambar lingkar tahun. */
export const TAHUN_BERDIRI_AWAL = 2007;
export const TAHUN_BERDIRI_AKHIR = 2008;

export type Babak = { tahun: string; judul: string; isi: string };

export const PERJALANAN: Babak[] = [
  {
    tahun: String(TAHUN_MULAI),
    judul: "Mulai dari kulakan kayu",
    isi: "Usaha ini dimulai dengan kulakan kayu jati: membeli kayu, lalu menjualnya kembali.",
  },
  {
    tahun: TAHUN_BERDIRI,
    judul: "Berdiri sebagai Kayu dan Mebel Jati Kembang",
    isi: "Dari berdagang kayu, usaha ini berdiri sebagai perusahaan kayu dan mebel di Kota Madiun dengan nama Jati Kembang.",
  },
];

/** Jumlah tahun sejak mulai kulakan, dihitung dari tanggal hari ini. */
export function lamaUsaha(sekarang = new Date()): number {
  return sekarang.getFullYear() - TAHUN_MULAI;
}
