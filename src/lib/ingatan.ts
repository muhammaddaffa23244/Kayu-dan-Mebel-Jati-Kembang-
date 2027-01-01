import "server-only";

/*
 * [TAMBAHAN] Ingatan sementara di memori server untuk data yang lambat diambil (API Google, cek status website).
 * Tujuannya agar tombol filter periode dan perpindahan halaman panel tidak menunggu Google setiap kali diklik.
 * - Permintaan yang sama dan sedang berjalan digabung (tidak memanggil Google dua kali bersamaan).
 * - Hasil yang gagal tidak disimpan, supaya percobaan berikutnya langsung mengambil ulang.
 * - Disimpan di memori proses Node (bukan file), jadi tidak memakan kuota disk hosting.
 */

type Isi = { nilai: unknown; habis: number };

const simpanan = new Map<string, Isi>();
const berjalan = new Map<string, Promise<unknown>>();
const BATAS_ISI = 200;

export async function ingat<T>(
  kunci: string,
  detik: number,
  ambil: () => Promise<T>,
  layakDisimpan: (v: T) => boolean = () => true,
): Promise<T> {
  const ada = simpanan.get(kunci);
  if (ada && ada.habis > Date.now()) return ada.nilai as T;
  const sedang = berjalan.get(kunci);
  if (sedang) return sedang as Promise<T>;

  const janji = ambil()
    .then((nilai) => {
      if (layakDisimpan(nilai)) {
        if (simpanan.size >= BATAS_ISI) simpanan.delete(simpanan.keys().next().value as string);
        simpanan.set(kunci, { nilai, habis: Date.now() + detik * 1000 });
      }
      return nilai;
    })
    .finally(() => berjalan.delete(kunci));
  berjalan.set(kunci, janji);
  return janji;
}

/** Hapus ingatan yang kuncinya diawali `awalan` (kosong = semua), mis. setelah akun Google dihubungkan ulang. */
export function lupakan(awalan = ""): void {
  for (const k of [...simpanan.keys()]) if (k.startsWith(awalan)) simpanan.delete(k);
}
