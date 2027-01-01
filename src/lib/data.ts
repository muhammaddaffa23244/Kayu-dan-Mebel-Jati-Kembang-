import "server-only";
import { cache } from "react";
import { cachePublik } from "./cache-publik";
import { query, queryOne } from "./db";

export type Pengaturan = {
  id_pengaturan: number;
  nama_website: string;
  logo: string | null;
  kontak: string | null;
  alamat: string;
  informasi_footer: string;
  info_transfer_manual: string | null;
  google_site_verification: string | null;
  ga_measurement_id: string | null;
  /** [TAMBAHAN] 1 = toko tutup sementara (maintenance): website tetap bisa dibuka, pembelian dinonaktifkan. */
  maintenance_aktif: number;
  maintenance_pesan: string | null;
};

export type Perusahaan = {
  id_perusahaan: number;
  nama_perusahaan: string;
  profil: string;
  alamat: string;
  no_telepon: string | null;
  email: string | null;
  website: string | null;
};

export type Kategori = { id_kategori: number; nama_kategori: string; slug: string; deskripsi: string };

export type Produk = {
  id_produk: number;
  id_kategori: number;
  nama_produk: string;
  slug: string;
  harga: number;
  ukuran: string;
  spesifikasi: string;
  deskripsi: string;
  gambar: string | null;
  alt_gambar: string | null;
  nama_kategori: string;
  slug_kategori: string;
  /** Rata-rata rating dari ulasan pelanggan (null bila belum ada ulasan). */
  rating_rata: number | null;
  jumlah_ulasan: number;
};

export type LayananPengantaran = {
  id_layanan: number;
  nama_layanan: string;
  biaya: number;
  estimasi: string | null;
  aktif: number;
};

const FALLBACK_PENGATURAN: Pengaturan = {
  id_pengaturan: 0,
  nama_website: "Jati Kembang",
  logo: null,
  kontak: null,
  alamat: "",
  informasi_footer: "",
  info_transfer_manual: null,
  google_site_verification: null,
  ga_measurement_id: null,
  maintenance_aktif: 0,
  maintenance_pesan: null,
};

export const getPengaturan = cache(
  cachePublik(async (): Promise<Pengaturan> => {
    return (await queryOne<Pengaturan>("SELECT * FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1")) ?? FALLBACK_PENGATURAN;
  }, "pengaturan"),
);

export const getPerusahaan = cache(
  cachePublik(async (): Promise<Perusahaan | null> => {
    return queryOne<Perusahaan>("SELECT * FROM perusahaan ORDER BY id_perusahaan LIMIT 1");
  }, "perusahaan"),
);

export const getKategoriList = cache(
  cachePublik(async (): Promise<Kategori[]> => {
    return query<Kategori>("SELECT * FROM kategori ORDER BY id_kategori");
  }, "kategori"),
);

const PRODUK_SELECT = `
  SELECT p.*, k.nama_kategori, k.slug AS slug_kategori,
    (SELECT AVG(u.rating) FROM ulasan u WHERE u.id_produk = p.id_produk) AS rating_rata,
    (SELECT COUNT(*) FROM ulasan u WHERE u.id_produk = p.id_produk) AS jumlah_ulasan
  FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori`;

/** Kategori beserta jumlah produknya (kartu kategori di beranda & filter katalog). */
export const getKategoriDenganJumlah = cache(
  cachePublik(async (): Promise<(Kategori & { jumlah: number })[]> => {
    return query<Kategori & { jumlah: number }>(
      `SELECT k.*, (SELECT COUNT(*) FROM produk p WHERE p.id_kategori = k.id_kategori) AS jumlah
       FROM kategori k ORDER BY k.id_kategori`,
    );
  }, "kategori-jumlah"),
);

export type EtalaseKategori = {
  id_kategori: number;
  nama_kategori: string;
  slug: string;
  jumlah: number;
  termurah: number | null;
  termahal: number | null;
  /** Satu foto mewakili kategori (pilihan FOTO_KATEGORI, atau foto produk pertama). */
  foto: Pick<Produk, "gambar" | "nama_produk" | "alt_gambar"> | null;
};

/*
 * Foto wakil tiap kategori dipilih dari katalog asli: yang latarnya rapi (bukan foto bengkel),
 * agar deretan kategori di beranda & halaman tentang terlihat seragam. Bila produknya dihapus
 * atau belum berfoto, dipakai foto produk pertama di kategori itu.
 */
const FOTO_KATEGORI = [
  "kusen-jati-model-03",
  "jendela-jati-model-03",
  "pintu-jati-model-03",
  "kursi-jati-model-03",
  "meja-jati-model-01",
  "dipan-jati-model-03",
  "rak-jati-model-05",
  "lemari-jati-model-04",
];

/** Kategori beserta jumlah model, rentang harga, dan satu foto wakil (beranda & tentang kami). */
export const getEtalaseKategori = cache(
  cachePublik(async (): Promise<EtalaseKategori[]> => {
    const [baris, foto] = await Promise.all([
      query<{ id_kategori: number; nama_kategori: string; slug: string; jumlah: number; termurah: number | null; termahal: number | null }>(
        `SELECT k.id_kategori, k.nama_kategori, k.slug, COUNT(p.id_produk) AS jumlah, MIN(p.harga) AS termurah, MAX(p.harga) AS termahal
         FROM kategori k LEFT JOIN produk p ON p.id_kategori = k.id_kategori
         GROUP BY k.id_kategori ORDER BY k.id_kategori`,
      ),
      query<{ id_kategori: number; gambar: string; nama_produk: string; alt_gambar: string | null; pilihan: boolean }>(
        `SELECT id_kategori, gambar, nama_produk, alt_gambar, slug IN (${FOTO_KATEGORI.map(() => "?").join(", ")}) AS pilihan
         FROM produk WHERE gambar IS NOT NULL AND gambar <> '' ORDER BY id_produk`,
        FOTO_KATEGORI,
      ),
    ]);
    const wakil = new Map<number, (typeof foto)[number]>();
    for (const f of foto) {
      const ada = wakil.get(Number(f.id_kategori));
      if (!ada || (f.pilihan && !ada.pilihan)) wakil.set(Number(f.id_kategori), f);
    }
    return baris.map((b) => {
      const f = wakil.get(Number(b.id_kategori));
      return {
        ...b,
        jumlah: Number(b.jumlah),
        termurah: b.termurah === null ? null : Number(b.termurah),
        termahal: b.termahal === null ? null : Number(b.termahal),
        foto: f ? { gambar: f.gambar, nama_produk: f.nama_produk, alt_gambar: f.alt_gambar } : null,
      };
    });
  }, "etalase-kategori"),
);

export async function cariProduk(opts: {
  q?: string;
  idKategori?: number;
  hargaMin?: number;
  hargaMax?: number;
  urut?: string;
  limit?: number;
  offset?: number;
}): Promise<{ items: Produk[]; total: number }> {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.q) {
    where.push("(p.nama_produk ILIKE ? OR p.deskripsi ILIKE ? OR p.spesifikasi ILIKE ? OR k.nama_kategori ILIKE ?)");
    const like = `%${opts.q}%`;
    params.push(like, like, like, like);
  }
  if (opts.idKategori) {
    where.push("p.id_kategori = ?");
    params.push(opts.idKategori);
  }
  if (opts.hargaMin !== undefined) {
    where.push("p.harga >= ?");
    params.push(opts.hargaMin);
  }
  if (opts.hargaMax !== undefined) {
    where.push("p.harga <= ?");
    params.push(opts.hargaMax);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const order =
    opts.urut === "harga-naik"
      ? "p.harga ASC"
      : opts.urut === "harga-turun"
        ? "p.harga DESC"
        : opts.urut === "terbaru"
          ? "p.id_produk DESC"
          : "p.nama_produk ASC";
  const [{ n }] = await query<{ n: number }>(
    `SELECT COUNT(*) AS n FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori ${whereSql}`,
    params,
  );
  const items = await query<Produk>(`${PRODUK_SELECT} ${whereSql} ORDER BY ${order} LIMIT ? OFFSET ?`, [
    ...params,
    opts.limit ?? 12,
    opts.offset ?? 0,
  ]);
  return { items, total: n };
}

export async function getProdukBySlug(slug: string): Promise<Produk | null> {
  return queryOne<Produk>(`${PRODUK_SELECT} WHERE p.slug = ?`, [slug]);
}

export async function getProdukById(id: number): Promise<Produk | null> {
  return queryOne<Produk>(`${PRODUK_SELECT} WHERE p.id_produk = ?`, [id]);
}

export async function getProdukTerkait(produk: Produk, limit = 4): Promise<Produk[]> {
  return query<Produk>(
    `${PRODUK_SELECT} WHERE p.id_produk <> ?
     ORDER BY (p.id_kategori = ?) DESC, p.id_produk DESC LIMIT ?`,
    [produk.id_produk, produk.id_kategori, limit],
  );
}

export const getLayananAktif = cache(
  cachePublik(async (): Promise<LayananPengantaran[]> => {
    return query<LayananPengantaran>("SELECT * FROM layanan_pengantaran WHERE aktif = 1 ORDER BY biaya, id_layanan");
  }, "layanan-aktif"),
);

export async function getRingkasanUlasan(idProduk: number) {
  const row = await queryOne<{ rata: number | null; jumlah: number }>(
    "SELECT AVG(rating) AS rata, COUNT(*) AS jumlah FROM ulasan WHERE id_produk = ?",
    [idProduk],
  );
  const sebaran = await query<{ rating: number; n: number }>(
    "SELECT rating, COUNT(*) AS n FROM ulasan WHERE id_produk = ? GROUP BY rating",
    [idProduk],
  );
  return {
    rata: row?.rata ? Number(row.rata) : null,
    jumlah: row?.jumlah ?? 0,
    /** Jumlah ulasan per bintang 5..1 */
    sebaran: [5, 4, 3, 2, 1].map((b) => ({ bintang: b, n: sebaran.find((x) => x.rating === b)?.n ?? 0 })),
  };
}

/** [TAMBAHAN] Kolom foto profil pelanggan (unggahan & Google) untuk avatar di navbar. */
export async function getFotoUser(idUser: number): Promise<{ foto: string | null; foto_google: string | null } | null> {
  return queryOne<{ foto: string | null; foto_google: string | null }>(`SELECT foto, foto_google FROM "user" WHERE id_user = ?`, [idUser]);
}

export async function getJumlahKeranjang(idUser: number): Promise<number> {
  const row = await queryOne<{ n: number | null }>(
    `SELECT SUM(dk.jumlah) AS n FROM keranjang k JOIN detail_keranjang dk ON dk.id_keranjang = k.id_keranjang
     WHERE k.id_user = ?`,
    [idUser],
  );
  return Number(row?.n ?? 0);
}

/** Jumlah pesanan pelanggan yang menunggu tindakannya: dibayar, dikonfirmasi diterima, atau diulas. */
export async function getPesananPerluTindakan(idUser: number): Promise<{ bayar: number; konfirmasi: number; ulasan: number; total: number }> {
  const row = await queryOne<{ bayar: number | null; konfirmasi: number | null; ulasan: number | null }>(
    `SELECT COUNT(*) FILTER (WHERE p.status_pesanan = 'menunggu_pembayaran') AS bayar,
            COUNT(*) FILTER (WHERE p.status_pesanan = 'dikirim' AND p.metode_pengiriman = 'pengantaran') AS konfirmasi,
            COUNT(*) FILTER (WHERE p.status_pesanan = 'selesai'
                AND (SELECT COUNT(DISTINCT dp.id_produk) FROM detail_pesanan dp WHERE dp.id_pesanan = p.id_pesanan)
                  > (SELECT COUNT(*) FROM ulasan u WHERE u.id_pesanan = p.id_pesanan)) AS ulasan
     FROM pesanan p WHERE p.id_user = ?`,
    [idUser],
  );
  const bayar = Number(row?.bayar ?? 0);
  const konfirmasi = Number(row?.konfirmasi ?? 0);
  const ulasan = Number(row?.ulasan ?? 0);
  return { bayar, konfirmasi, ulasan, total: bayar + konfirmasi + ulasan };
}

export type ItemKeranjang = {
  id_detail_keranjang: number;
  id_produk: number;
  jumlah: number;
  nama_produk: string;
  slug: string;
  harga: number;
  ukuran: string;
  gambar: string | null;
  alt_gambar: string | null;
};

export async function getIsiKeranjang(idUser: number): Promise<ItemKeranjang[]> {
  return query<ItemKeranjang>(
    `SELECT dk.id_detail_keranjang, dk.id_produk, dk.jumlah, p.nama_produk, p.slug, p.harga, p.ukuran, p.gambar, p.alt_gambar
     FROM keranjang k JOIN detail_keranjang dk ON dk.id_keranjang = k.id_keranjang
     JOIN produk p ON p.id_produk = dk.id_produk WHERE k.id_user = ? ORDER BY dk.id_detail_keranjang`,
    [idUser],
  );
}

export function gambarUrl(fileName: string | null | undefined): string | null {
  return fileName ? `/gambar/produk/${encodeURIComponent(fileName)}` : null;
}
