import "server-only";
import { execute, query } from "./db";
import { TAHUN_MULAI } from "./sejarah";

/*
 * [TAMBAHAN] Draf SEO otomatis (SEO On-Page, Subbab 3.5.3). Admin tidak perlu menyalin konten SEO
 * satu per satu: website menyusun draf untuk setiap halaman yang belum punya konten SEO.
 * - Produk dan kategori yang sudah dikenal memakai deskripsi hasil pengamatan foto (disusun 28 Des 2026).
 * - Produk atau kategori baru memakai aturan yang sama dari nama, kategori, dan harganya.
 * - Harga dan jumlah model selalu diambil dari database saat draf dibuat, jadi tidak basi.
 * Draf disimpan berstatus "draf" sehingga belum tampil di halaman publik sampai dipublikasikan.
 */

export type DrafSeo = {
  id_produk: number | null;
  url: string;
  label: string;
  keyword: string;
  title: string;
  meta_description: string;
  heading: string;
  alt_image: string | null;
  internal_link: string;
  /** Teks deskripsi On-Page (produk/kategori); null untuk halaman lain. */
  deskripsi: string | null;
};

const MEREK = "Jati Kembang";

/** Deskripsi per produk dari foto katalog. Hanya dipakai bila foto produk masih foto aslinya (gambar = <slug>.jpg). */
const PRODUK: Record<string, { frasa: string; h1: string; alt: string }> = {
  "kusen-jati-model-01": { frasa: "kusen jendela jati besar", h1: "Kusen jendela jati besar, model 01", alt: "Rangka kusen jendela kayu jati besar dengan beberapa sekat, belum dipasang kaca, di bengkel Jati Kembang" },
  "kusen-jati-model-02": { frasa: "kusen pintu jati dengan boven", h1: "Kusen pintu jati dengan boven, model 02", alt: "Kusen pintu kayu jati warna natural dengan boven di atasnya, terpasang di dinding rumah" },
  "kusen-jati-model-03": { frasa: "kusen jendela jati natural", h1: "Kusen jendela jati natural, model 03", alt: "Beberapa rangka kusen jendela kayu jati warna natural berbagai ukuran disandarkan di dinding" },
  "kusen-jati-model-04": { frasa: "kusen pintu jendela jati gabungan", h1: "Kusen pintu dan jendela jati gabungan, model 04", alt: "Kusen kayu jati gabungan untuk pintu dan jendela samping dengan ventilasi atas, belum difinishing" },
  "kusen-jati-model-05": { frasa: "kusen pintu jati cokelat kemerahan", h1: "Kusen pintu jati cokelat kemerahan, model 05", alt: "Tumpukan kusen pintu kayu jati finishing cokelat kemerahan di gudang" },
  "kusen-jati-model-06": { frasa: "kusen pintu jati dengan ventilasi", h1: "Kusen pintu jati dengan ventilasi atas, model 06", alt: "Kusen pintu kayu jati finishing cokelat kemerahan dengan lubang ventilasi atas, terpasang di dinding bata" },
  "jendela-jati-model-01": { frasa: "jendela jati kaca ramping", h1: "Jendela jati kaca model ramping, model 01", alt: "Deretan jendela kaca ramping berbingkai kayu jati yang terbuka ke luar di dalam ruangan" },
  "jendela-jati-model-02": { frasa: "jendela jati dua daun kaca", h1: "Jendela jati dua daun kaca, model 02", alt: "Jendela kayu jati dua daun dengan sekat kaca kotak-kotak dalam keadaan terbuka" },
  "jendela-jati-model-03": { frasa: "jendela jati kaca dan panel", h1: "Jendela jati kaca atas panel bawah, model 03", alt: "Jendela kayu jati dua daun dengan kaca di bagian atas dan panel kayu di bawah, finishing cokelat kemerahan" },
  "jendela-jati-model-04": { frasa: "jendela jati empat daun", h1: "Jendela jati empat daun minimalis, model 04", alt: "Jendela kayu jati empat daun dengan kisi minimalis terpasang di dinding batu alam" },
  "jendela-jati-model-05": { frasa: "jendela jati tinggi dua daun", h1: "Jendela jati tinggi dua daun, model 05", alt: "Jendela kayu jati tinggi dua daun dengan kaca dan boven di bagian atas" },
  "jendela-jati-model-06": { frasa: "jendela jati lengkung krepyak", h1: "Jendela jati lengkung dengan krepyak, model 06", alt: "Jendela kayu jati berbentuk lengkung dengan daun krepyak terbuka di dinding rumah" },
  "pintu-jati-model-01": { frasa: "pintu jati minimalis", h1: "Pintu jati minimalis motif garis, model 01", alt: "Daun pintu kayu jati minimalis dengan motif garis horizontal hitam" },
  "pintu-jati-model-02": { frasa: "pintu jati motif belah ketupat", h1: "Pintu jati motif belah ketupat, model 02", alt: "Pintu kayu jati satu daun warna cokelat tua dengan ukiran motif belah ketupat dan gagang besi" },
  "pintu-jati-model-03": { frasa: "pintu kupu tarung jati minimalis", h1: "Pintu kupu tarung jati minimalis, model 03", alt: "Pintu kupu tarung kayu jati warna natural dengan gagang hitam panjang di pintu masuk rumah" },
  "pintu-jati-model-04": { frasa: "pintu kupu tarung jati kaca", h1: "Pintu kupu tarung jati dengan kaca, model 04", alt: "Pintu kupu tarung kayu jati finishing merah dengan kaca kecil memanjang di teras rumah" },
  "pintu-jati-model-05": { frasa: "daun pintu jati panel", h1: "Daun pintu jati panel, model 05", alt: "Dua daun pintu kayu jati model panel dengan finishing mengkilap" },
  "pintu-jati-model-06": { frasa: "pintu kupu tarung jati klasik", h1: "Pintu kupu tarung jati klasik, model 06", alt: "Pintu kupu tarung kayu jati model panel klasik dengan kusen berlis di atasnya" },
  "kursi-jati-model-01": { frasa: "kursi teras jati", h1: "Kursi teras jati, model 01", alt: "Dua kursi teras kayu jati sandaran melengkung dengan meja bundar di tengah" },
  "kursi-jati-model-02": { frasa: "kursi makan jati", h1: "Kursi makan jati sandaran tinggi, model 02", alt: "Kursi makan kayu jati dengan sandaran tinggi bersusun jari-jari tegak" },
  "kursi-jati-model-03": { frasa: "set meja makan jati 4 kursi", h1: "Set meja makan jati 4 kursi, model 03", alt: "Satu set meja makan kayu jati persegi panjang dengan empat kursi" },
  "kursi-jati-model-04": { frasa: "kursi cafe jati", h1: "Kursi cafe jati sandaran lengkung, model 04", alt: "Kursi kayu jati dengan sandaran lengkung lebar dan dudukan cekung, cocok untuk cafe" },
  "kursi-jati-model-05": { frasa: "kursi jati natural", h1: "Kursi jati natural, model 05", alt: "Beberapa kursi kayu jati warna natural dengan sandaran jari-jari di bengkel" },
  "kursi-jati-model-06": { frasa: "kursi tamu sudut jati", h1: "Kursi tamu sudut jati, model 06", alt: "Set kursi tamu sudut model L dari kayu jati dengan meja kaca di tengah" },
  "meja-jati-model-01": { frasa: "meja lesehan jati", h1: "Meja lesehan jati, model 01", alt: "Meja lesehan kayu jati rendah dengan finishing cokelat kemerahan mengkilap" },
  "meja-jati-model-02": { frasa: "meja jati kaki lengkung", h1: "Meja jati kaki lengkung natural, model 02", alt: "Meja kayu warna natural dengan kaki tebal berbentuk lengkung di teras" },
  "meja-jati-model-03": { frasa: "meja kerja jati minimalis", h1: "Meja kerja jati minimalis, model 03", alt: "Meja kerja kayu jati minimalis warna natural dengan empat kaki lurus" },
  "meja-jati-model-04": { frasa: "meja tamu jati ukir", h1: "Meja tamu jati ukir, model 04", alt: "Meja tamu kayu jati dengan ukiran di permukaan atas dan kaki pendek" },
  "meja-jati-model-05": { frasa: "meja makan jati", h1: "Meja makan jati kaki lengkung, model 05", alt: "Meja makan kayu jati persegi panjang dengan kaki lengkung di bengkel" },
  "meja-jati-model-06": { frasa: "meja jati papan utuh", h1: "Meja jati papan utuh, model 06", alt: "Meja dengan papan kayu utuh bertepi alami dan kaki rangka persegi" },
  "dipan-jati-model-01": { frasa: "dipan jati minimalis", h1: "Dipan jati minimalis, model 01", alt: "Dipan kayu jati minimalis finishing mengkilap dengan sandaran bermotif garis" },
  "dipan-jati-model-02": { frasa: "dipan jati klasik", h1: "Dipan jati klasik sandaran lengkung, model 02", alt: "Dipan kayu jati klasik warna cokelat tua dengan sandaran kepala melengkung" },
  "dipan-jati-model-03": { frasa: "dipan jati panel", h1: "Dipan jati panel, model 03", alt: "Dipan kayu jati dengan sandaran panel finishing merah mengkilap" },
  "dipan-jati-model-04": { frasa: "dipan jati laci", h1: "Dipan jati dengan laci, model 04", alt: "Dipan kayu jati warna natural dengan laci di sisi bawah" },
  "dipan-jati-model-05": { frasa: "dipan jati sandaran rak", h1: "Dipan jati sandaran rak, model 05", alt: "Dipan kayu jati dengan rak di sandaran kepala dan nakas di sampingnya" },
  "dipan-jati-model-06": { frasa: "dipan sorong jati", h1: "Dipan sorong jati, model 06", alt: "Dipan sorong kayu jati dengan ranjang tarik di bagian bawah" },
  "rak-jati-model-01": { frasa: "rak dinding sudut jati", h1: "Rak dinding sudut jati, model 01", alt: "Rak dinding sudut dari kayu jati bersusun empat berisi buku dan tanaman" },
  "rak-jati-model-02": { frasa: "rak buku jati", h1: "Rak buku jati, model 02", alt: "Rak buku kayu jati tinggi lima susun tanpa pintu di bengkel" },
  "rak-jati-model-03": { frasa: "rak dinding jati susun", h1: "Rak dinding jati susun, model 03", alt: "Rak dinding kayu jati empat susun dengan tiang di tengah" },
  "rak-jati-model-04": { frasa: "rak pajangan jati", h1: "Rak pajangan jati pintu rotan, model 04", alt: "Rak pajangan kayu jati tiga susun dengan dua pintu rotan di bawah dan kaki ramping" },
  "rak-jati-model-05": { frasa: "rak gantung jati", h1: "Rak gantung jati, model 05", alt: "Rak gantung kayu jati tiga susun dengan tali di dinding berisi hiasan" },
  "rak-jati-model-06": { frasa: "rak ambalan jati", h1: "Rak ambalan jati, model 06", alt: "Tiga papan rak ambalan kayu jati dengan siku penyangga di dinding" },
  "lemari-jati-model-01": { frasa: "lemari pakaian jati 4 pintu", h1: "Lemari pakaian jati 4 pintu, model 01", alt: "Lemari pakaian kayu jati empat pintu warna cokelat tua dengan gagang panjang" },
  "lemari-jati-model-02": { frasa: "lemari pakaian jati 3 pintu laci", h1: "Lemari pakaian jati 3 pintu dengan laci, model 02", alt: "Lemari pakaian kayu jati tiga pintu dengan laci di bagian bawah" },
  "lemari-jati-model-03": { frasa: "lemari jati besar dengan cermin", h1: "Lemari jati besar dengan cermin, model 03", alt: "Lemari pakaian kayu jati besar berpintu banyak dengan cermin di tengah" },
  "lemari-jati-model-04": { frasa: "lemari jati ukir", h1: "Lemari jati ukir, model 04", alt: "Lemari pakaian kayu jati empat pintu dengan ukiran dan empat laci di bawah" },
  "lemari-jati-model-05": { frasa: "lemari jati pintu geser", h1: "Lemari jati pintu geser, model 05", alt: "Lemari pakaian kayu jati dua pintu geser dengan cermin panjang" },
  "lemari-jati-model-06": { frasa: "lemari pakaian jati 3 pintu", h1: "Lemari pakaian jati 3 pintu, model 06", alt: "Lemari pakaian kayu jati tiga pintu model klasik dengan satu pintu terbuka" },
};

/** Isi kategori yang dikenal (dari foto produk di kategori itu) dan tautan ke kategori yang berkaitan. */
const KATEGORI: Record<string, { isi: string; link: string }> = {
  kusen: { isi: "kusen pintu dan jendela", link: "/kategori/pintu" },
  jendela: { isi: "jendela satu, dua, dan empat daun", link: "/kategori/kusen" },
  pintu: { isi: "daun pintu panel dan pintu kupu tarung", link: "/kategori/kusen" },
  kursi: { isi: "kursi makan, kursi teras, dan set kursi tamu", link: "/kategori/meja" },
  meja: { isi: "meja makan, meja tamu, dan meja kerja", link: "/kategori/kursi" },
  dipan: { isi: "dipan minimalis, dipan laci, dan dipan sorong", link: "/kategori/lemari" },
  rak: { isi: "rak dinding, rak buku, dan rak pajangan", link: "/kategori/lemari" },
  lemari: { isi: "lemari pakaian dua sampai lima pintu", link: "/kategori/dipan" },
};

/** Kegunaan tiap kategori, dipakai di deskripsi produk dan kategori. Hanya fakta umum, tanpa klaim yang tidak bisa dibuktikan. */
const GUNA: Record<string, string> = {
  kusen: "Kusen menjadi rangka tempat pintu dan jendela terpasang, jadi ukurannya perlu pas dengan lubang dinding. Sebutkan lebar dan tinggi lubang saat bertanya, supaya kusen dibuat sesuai rumah Anda.",
  jendela: "Jendela kayu jati menjadi jalan masuk cahaya dan udara. Daunnya bisa dibuat dengan kaca, panel kayu, atau krepyak, menyesuaikan kebutuhan ruangan.",
  pintu: "Pintu jati cocok untuk pintu depan maupun pintu kamar. Pilih satu daun untuk lubang pintu biasa, atau kupu tarung untuk pintu masuk yang lebar.",
  kursi: "Kursi jati kuat dipakai setiap hari, baik di ruang makan, ruang tamu, teras, maupun cafe.",
  meja: "Meja jati punya permukaan yang kokoh untuk makan, bekerja, atau menerima tamu, dan serat kayunya tetap terlihat setelah difinishing.",
  dipan: "Dipan jati menjadi rangka tempat tidur yang menopang kasur. Sebutkan ukuran kasur Anda, misalnya 160 × 200 cm, agar rangkanya dibuat pas.",
  rak: "Rak jati membantu menata buku, hiasan, atau tanaman. Ukuran dan jumlah susunnya bisa disesuaikan dengan dinding atau sudut ruangan.",
  lemari: "Lemari jati memberi ruang simpan pakaian yang lega. Jumlah pintu, laci, dan cermin bisa disesuaikan dengan luas kamar.",
};

const PESAN =
  "Ukuran dan finishing bisa disesuaikan pesanan. Pesan lewat website, lalu pilih diambil di workshop Pilangbango, Kartoharjo, Kota Madiun, atau diantar.";

const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const besar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const kecil = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const judulKata = (s: string) => s.split(" ").map((w) => (/^\d/.test(w) ? w : besar(w))).join(" ");
/** Pilih kalimat terpanjang yang masih di dalam batas; bila semua terlalu panjang, ambil yang terpendek. */
const pilih = (calon: string[], maks: number) => calon.find((x) => x.length <= maks) ?? calon[calon.length - 1];
/** Title terlalu pendek (< 30 karakter) diberi nama kota agar tetap informatif. */
function judul(inti: string): string {
  const t = `${inti} | ${MEREK}`;
  if (t.length > 60) return inti.slice(0, 60).trim();
  return t.length < 30 ? `${inti} | ${MEREK} Madiun` : t;
}

type BarisProduk = { id_produk: number; nama_produk: string; slug: string; harga: string | number; gambar: string | null; alt_gambar: string | null; nama_kategori: string; slug_kategori: string };
type BarisKategori = { nama_kategori: string; slug: string; deskripsi: string | null; jumlah: number; termurah: string | number | null };

function drafProduk(p: BarisProduk): DrafSeo {
  const harga = Number(p.harga);
  const model = p.slug.match(/-model-(\d+)$/)?.[1];
  const d = PRODUK[p.slug] && p.gambar === `${p.slug}.jpg` ? PRODUK[p.slug] : undefined;
  const frasa = d?.frasa ?? p.nama_produk.toLowerCase();
  const sebut = d && model ? `${frasa} model ${model}` : frasa;
  const kwKategori = `${p.nama_kategori.toLowerCase()} jati Madiun`;
  const deskripsi = [
    d
      ? `${besar(sebut)} dari ${MEREK}, Kota Madiun. Pada foto terlihat ${kecil(d.alt).replace(/\.$/, "")}.`
      : `${p.nama_produk} dari ${MEREK}, Kota Madiun, dibuat dari kayu jati.`,
    GUNA[p.slug_kategori],
    `Harga ${rp(harga)}. ${PESAN}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    id_produk: p.id_produk,
    url: `/produk/${p.slug}`,
    label: p.nama_produk,
    keyword: (frasa === kwKategori ? frasa : `${frasa}, ${kwKategori}`).slice(0, 150),
    title: judul(d && model ? `${judulKata(frasa)} Model ${model}` : judulKata(p.nama_produk)),
    meta_description: pilih(
      [
        `${besar(sebut)} dari ${MEREK}, Kota Madiun. Harga ${rp(harga)}, ukuran dan finishing bisa disesuaikan pesanan. Cek foto dan detailnya.`,
        `${besar(sebut)} dari ${MEREK}, Kota Madiun. Harga ${rp(harga)}, ukuran dan finishing bisa disesuaikan pesanan.`,
        `${besar(sebut)} dari ${MEREK}, Kota Madiun. Harga ${rp(harga)}, ukuran bisa disesuaikan.`.slice(0, 160),
      ],
      160,
    ),
    heading: (d?.h1 ?? p.nama_produk).slice(0, 150),
    alt_image: (d?.alt ?? p.alt_gambar ?? `${p.nama_produk} dari ${MEREK}, Kota Madiun`).slice(0, 255),
    internal_link: `/kategori/${p.slug_kategori}`,
    deskripsi,
  };
}

function drafKategori(k: BarisKategori): DrafSeo {
  const kw = `${k.nama_kategori.toLowerCase()} jati Madiun`;
  const dikenal = KATEGORI[k.slug];
  const isi = dikenal?.isi ?? (k.deskripsi ?? "").replace(/\.$/, "").toLowerCase();
  const harga = k.termurah != null ? `, harga mulai ${rp(Number(k.termurah))}` : "";
  const awal = `${k.nama_kategori} kayu jati dari ${MEREK}, Kota Madiun${isi ? `: ${isi}` : ""}. ${k.jumlah} model${harga}.`;
  const deskripsi = [
    `${k.nama_kategori} kayu jati buatan ${MEREK}, Kota Madiun${isi ? `, mulai dari ${isi}` : ""}. Tersedia ${k.jumlah} model${harga}.`,
    GUNA[k.slug],
    `Buka tiap model untuk melihat foto dan harganya. ${PESAN}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    id_produk: null,
    url: `/kategori/${k.slug}`,
    label: `Kategori: ${k.nama_kategori}`,
    keyword: kw,
    title: pilih([`${judulKata(kw)}${k.termurah != null ? `, Harga Mulai ${rp(Number(k.termurah))}` : ""} | ${MEREK}`, `${judulKata(kw)} | ${MEREK}`], 60),
    meta_description: pilih(
      [`${awal} Ukuran dan finishing bisa disesuaikan.`, `${awal} Ukuran bisa disesuaikan.`, awal.slice(0, 160)],
      160,
    ),
    heading: besar(kw),
    alt_image: null,
    internal_link: dikenal?.link ?? "/katalog",
    deskripsi,
  };
}

function drafHalaman(totalProduk: number): DrafSeo[] {
  return [
    {
      id_produk: null, url: "/", label: "Beranda",
      keyword: "mebel jati Madiun, kusen jati Madiun",
      title: `Kusen, Pintu & Mebel Jati Madiun | ${MEREK}`,
      meta_description: `${MEREK}, usaha kayu dan mebel jati di Kota Madiun. Kusen, pintu, jendela, kursi, meja, dipan, rak, dan lemari, bisa pesan ukuran sesuai rumah Anda.`,
      heading: "Dari kusen sampai lemari, semua dari kayu jati Madiun.",
      alt_image: null, internal_link: "/katalog", deskripsi: null,
    },
    {
      id_produk: null, url: "/katalog", label: "Katalog & pencarian",
      keyword: "katalog mebel jati, harga kusen jati",
      title: `Katalog & Harga Kusen, Pintu, Mebel Jati | ${MEREK}`,
      meta_description: pilih(
        [
          `Katalog ${totalProduk} model kayu jati ${MEREK} Madiun: kusen, pintu, jendela, kursi, meja, dipan, rak, dan lemari. Lihat foto, ukuran, dan harga tiap model.`,
          `Katalog kayu jati ${MEREK} Madiun: kusen, pintu, jendela, kursi, meja, dipan, rak, dan lemari. Lihat foto, ukuran, dan harga tiap model.`,
        ],
        160,
      ),
      heading: "Katalog kusen, pintu, dan mebel jati",
      alt_image: null, internal_link: "/tentang-kontak", deskripsi: null,
    },
    {
      id_produk: null, url: "/tentang-kontak", label: "Tentang & kontak",
      keyword: `toko mebel jati Kota Madiun, ${MEREK} Madiun`,
      title: `Tentang ${MEREK} | Mebel Jati Kota Madiun`,
      meta_description: `${MEREK} di Pilangbango, Kartoharjo, Kota Madiun membuat kusen, pintu, jendela, dan mebel kayu jati. Lihat alamat, peta, dan cara pesan ukuran khusus.`,
      heading: `Berawal dari kulakan kayu jati pada ${TAHUN_MULAI}`,
      alt_image: null, internal_link: "/katalog", deskripsi: null,
    },
  ];
}

/** Draf untuk SEMUA halaman target (halaman utama, kategori, produk), urut seperti menu SEO. */
export async function susunSemuaDrafSeo(): Promise<DrafSeo[]> {
  const [produk, kategori] = await Promise.all([
    query<BarisProduk>(
      `SELECT p.id_produk, p.nama_produk, p.slug, p.harga, p.gambar, p.alt_gambar, k.nama_kategori, k.slug AS slug_kategori
       FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori ORDER BY k.id_kategori, p.nama_produk`,
    ),
    query<BarisKategori>(
      `SELECT k.nama_kategori, k.slug, k.deskripsi, COUNT(p.id_produk)::int AS jumlah, MIN(p.harga) AS termurah
       FROM kategori k LEFT JOIN produk p ON p.id_kategori = k.id_kategori GROUP BY k.id_kategori ORDER BY k.id_kategori`,
    ),
  ]);
  return [...drafHalaman(produk.length), ...kategori.map(drafKategori), ...produk.map(drafProduk)];
}

/** Draf hanya untuk halaman yang belum punya konten SEO (draf maupun publikasi). */
export async function susunDrafSeoBaru(): Promise<DrafSeo[]> {
  const [semua, ada] = await Promise.all([
    susunSemuaDrafSeo(),
    query<{ url: string; id_produk: number | null }>("SELECT url, id_produk FROM konten_seo"),
  ]);
  const url = new Set(ada.map((r) => r.url));
  const produk = new Set(ada.map((r) => r.id_produk).filter((x): x is number => x != null));
  return semua.filter((d) => !url.has(d.url) && !(d.id_produk != null && produk.has(d.id_produk)));
}

/**
 * Isi kolom deskripsi pada draf yang masih kosong (draf dibuat sebelum kolom ini ada).
 * Hanya menyentuh baris berstatus draf, jadi halaman publik tidak berubah.
 */
export async function lengkapiDeskripsiDraf(): Promise<number> {
  const draf = (await susunSemuaDrafSeo()).filter((d) => d.deskripsi);
  if (draf.length === 0) return 0;
  const r = await execute(
    `UPDATE konten_seo s SET deskripsi = v.d
     FROM jsonb_to_recordset(?::jsonb) AS v(u text, d text)
     WHERE s.url = v.u AND s.status = 'draf' AND s.deskripsi IS NULL`,
    [JSON.stringify(draf.map((d) => ({ u: d.url, d: d.deskripsi })))],
  );
  return r.affectedRows;
}
