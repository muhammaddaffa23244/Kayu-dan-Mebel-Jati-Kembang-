import type { BarisHarian } from "./google-inti";

/*
 * [TAMBAHAN] Isi PDF rekap harian penelitian SEO (tanpa akses jaringan/database, mudah diuji).
 * Dipakai src/lib/rekap-harian.ts: angka kemarin, perbandingan dengan hari sebelumnya,
 * 7 hari terakhir, dan rata-rata per hari periode sebelum dan setelah penerapan SEO On-Page.
 */

type Rentang = { dari: string; sampai: string };
export type MasukanRekap = {
  baris: BarisHarian[];
  hariIni: string;
  periode: { sebelum: Rentang; sesudah: Rentang };
  /** Waktu pengambilan data terakhir dari Google. */
  terakhir: Date | null;
  /** Peringatan tambahan, mis. pengambilan data malam ini gagal. */
  peringatan: string[];
};

const TZ = "Asia/Jakarta";
const keDate = (t: string) => new Date(`${t}T12:00:00+07:00`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...o });
export const tglPanjang = (t: string) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(keDate(t));
export const tglPendek = (t: string) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(keDate(t));
export const jam = (d: Date) => fmt({ hour: "2-digit", minute: "2-digit" }).format(d).replace(":", ".");
export const angka = (n: number, desimal = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: desimal, minimumFractionDigits: 0 }).format(n);
export const lamaKunjungan = (durasi: number, sesi: number) => {
  if (sesi <= 0) return "-";
  const d = Math.round(durasi / sesi);
  return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;
};

export function geserHari(t: string, n: number): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const selisihHari = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Hari terakhir rekap disimpan: tiga hari setelah periode sesudah berakhir, saat angka Search Console sudah lengkap. */
export function batasKirim(periode: MasukanRekap["periode"]): string {
  return geserHari(periode.sesudah.sampai, 3);
}

/** Tahap terjauh yang dicapai pengunjung pada satu hari. */
export function tahapTerjauh(b: BarisHarian): string {
  if (b.event.purchase > 0) return "membeli";
  if (b.event.begin_checkout > 0) return "checkout";
  if (b.event.add_to_cart > 0) return "memasukkan ke keranjang";
  if (b.event.view_item > 0) return "melihat produk";
  if (b.sesi > 0) return "membuka website";
  return "belum ada pengunjung";
}

export type RataRata = { hari: number; tayangan: number; klik: number; pengguna: number; sesi: number; organik: number; halaman: number; produk: number };
export function rataRata(baris: BarisHarian[], fase: "sebelum" | "sesudah"): RataRata | null {
  const b = baris.filter((x) => x.fase === fase);
  if (b.length === 0) return null;
  const r = (f: (x: BarisHarian) => number) => b.reduce((s, x) => s + f(x), 0) / b.length;
  return {
    hari: b.length,
    tayangan: r((x) => x.tayangan),
    klik: r((x) => x.klik),
    pengguna: r((x) => x.pengguna),
    sesi: r((x) => x.sesi),
    organik: r((x) => x.sesiOrganik),
    halaman: r((x) => x.event.page_view),
    produk: r((x) => x.event.view_item),
  };
}

export const BARIS_TABEL = 7;

/** Angka rekap satu hari (hari sebelum `hariIni`) untuk PDF. */
export function dataRekap(m: MasukanRekap) {
  const kemarin = geserHari(m.hariIni, -1);
  const urut = [...m.baris].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const k = urut.find((b) => b.tanggal === kemarin) ?? null;
  const sebelumK = urut.find((b) => b.tanggal === geserHari(kemarin, -1)) ?? null;
  const terbaru = urut.slice(-BARIS_TABEL).reverse();
  const rata = { sebelum: rataRata(urut, "sebelum"), sesudah: rataRata(urut, "sesudah") };
  const peringatan = [...m.peringatan];
  if (!k && kemarin >= m.periode.sebelum.dari && kemarin <= m.periode.sesudah.sampai) {
    peringatan.push(`Data ${tglPanjang(kemarin)} belum tercatat. Website mencoba lagi setiap jam; bila besok masih kosong, buka Monitoring SEO lalu tekan Ambil sekarang.`);
  }
  if (m.terakhir && Date.now() - m.terakhir.getTime() > 3 * 3_600_000) {
    peringatan.push(`Pengambilan data terakhir pukul ${jam(m.terakhir)} WIB, lebih dari 3 jam lalu. Periksa koneksi akun Google di Monitoring SEO.`);
  }

  const fase = k?.fase ?? (kemarin >= m.periode.sesudah.dari ? "sesudah" : "sebelum");
  const rentang = m.periode[fase];
  const hariKe = selisihHari(rentang.dari, kemarin) + 1;
  const totalHari = selisihHari(rentang.dari, rentang.sampai) + 1;
  const namaFase = fase === "sebelum" ? "sebelum penerapan SEO On-Page" : "setelah penerapan SEO On-Page";
  const keterangan = hariKe >= 1 && hariKe <= totalHari ? `Periode ${namaFase}, hari ke-${hariKe} dari ${totalHari}` : `Periode ${namaFase}`;


  // --- Angka utama kemarin + selisih dengan hari sebelumnya
  const kartu: { label: string; nilai: string; banding: string }[] = k
    ? [
        ["Impressions", k.tayangan, sebelumK?.tayangan],
        ["Clicks", k.klik, sebelumK?.klik],
        ["Kunjungan dari Google", k.sesiOrganik, sebelumK?.sesiOrganik],
        ["Pengguna", k.pengguna, sebelumK?.pengguna],
        ["Kunjungan", k.sesi, sebelumK?.sesi],
        ["Produk dilihat", k.event.view_item, sebelumK?.event.view_item],
      ].map(([label, nilai, lalu]) => {
        const n = nilai as number;
        const l = lalu as number | undefined;
        const d = l === undefined ? null : n - l;
        return { label: label as string, nilai: angka(n), banding: d === null ? "" : d === 0 ? "sama" : `${d > 0 ? "+" : "−"}${angka(Math.abs(d))}` };
      })
    : [];

  const corong = k
    ? [
        ["Membuka website", k.sesi],
        ["Melihat produk", k.event.view_item],
        ["Keranjang", k.event.add_to_cart],
        ["Checkout", k.event.begin_checkout],
        ["Membeli", k.event.purchase],
      ]
    : [];
  return { kemarin, k, sebelumK, terbaru, rata, peringatan, keterangan, kartu, corong };
}
export type DataRekap = ReturnType<typeof dataRekap>;

/** Isi PDF rekap satu hari, sudah berupa teks siap cetak (digambar oleh src/lib/rekap-pdf.ts). */
export type LaporanPdf = {
  tanggal: string;
  namaFile: string;
  judul: string;
  keterangan: string;
  status: string;
  adaData: boolean;
  kartu: { label: string; nilai: string; banding: string }[];
  corong: { label: string; nilai: number }[];
  tahap: string;
  semua: { label: string; kini: string; lalu: string; sumber: string }[];
  catatan: string[];
  tujuh: { kolom: string[]; baris: string[][]; keterangan: string };
  rata: { kolom: string[]; baris: string[][] } | null;
  kaki: string;
};

export function isiPdfRekap(m: MasukanRekap, dibuat = new Date()): LaporanPdf {
  const d = dataRekap(m);
  const { k, sebelumK } = d;
  const persen = (n: number) => `${angka(n, 1)}%`;
  const GSC = "Google Search Console";
  const GA4 = "Google Analytics 4";
  type Ukur = [string, (b: BarisHarian) => number, (n: number) => string, string, ((b: BarisHarian) => boolean)?];
  const ukur: Ukur[] = [
    ["Impressions (tayangan di Google)", (b) => b.tayangan, (n) => angka(n), GSC],
    ["Clicks (klik dari Google)", (b) => b.klik, (n) => angka(n), GSC],
    ["CTR (click-through rate)", (b) => (b.tayangan > 0 ? (b.klik / b.tayangan) * 100 : 0), persen, GSC, (b) => b.tayangan > 0],
    ["Average position (posisi rata-rata)", (b) => b.posisi, (n) => angka(n, 1), GSC, (b) => b.tayangan > 0],
    ["Pengguna (users)", (b) => b.pengguna, (n) => angka(n), GA4],
    ["Kunjungan (sessions)", (b) => b.sesi, (n) => angka(n), GA4],
    ["Kunjungan organik dari Google", (b) => b.sesiOrganik, (n) => angka(n), GA4],
    ["Halaman dibuka (page_view)", (b) => b.event.page_view, (n) => angka(n), GA4],
    ["Lama kunjungan rata-rata (menit)", (b) => b.durasi, () => "", GA4, (b) => b.sesi > 0],
    ["Sesi aktif (engaged sessions)", (b) => (b.sesi > 0 ? (b.sesiAktif / b.sesi) * 100 : 0), persen, GA4, (b) => b.sesi > 0],
    ["Produk dilihat (view_item)", (b) => b.event.view_item, (n) => angka(n), GA4],
    ["Masuk keranjang (add_to_cart)", (b) => b.event.add_to_cart, (n) => angka(n), GA4],
    ["Mulai checkout (begin_checkout)", (b) => b.event.begin_checkout, (n) => angka(n), GA4],
    ["Pembelian (purchase)", (b) => b.event.purchase, (n) => angka(n), GA4],
  ];
  const nilai = (u: Ukur, b: BarisHarian | null) => {
    if (!b) return "-";
    if (u[4] && !u[4](b)) return "-";
    if (u[0].startsWith("Lama")) return lamaKunjungan(b.durasi, b.sesi);
    return u[2](u[1](b));
  };
  const kolomRata: [string, keyof RataRata][] = [
    ["Impressions", "tayangan"], ["Clicks", "klik"], ["Kunjungan dari Google", "organik"], ["Pengguna", "pengguna"],
    ["Kunjungan", "sesi"], ["Halaman dibuka", "halaman"], ["Produk dilihat", "produk"],
  ];
  const isiRata = (r: RataRata | null, kunci: keyof RataRata) => (r ? angka(r[kunci], 1) : "-");
  return {
    tanggal: d.kemarin,
    namaFile: `Rekap SEO Jati Kembang ${d.kemarin}.pdf`,
    judul: tglPanjang(d.kemarin),
    keterangan: d.keterangan,
    status: !k
      ? "Data hari ini belum tercatat."
      : k.final
        ? "Angka sudah final."
        : "Angka masih sementara: Search Console biasanya lengkap 2-3 hari kemudian. PDF ini diperbarui otomatis tiap malam pukul 23.59 WIB sampai angkanya final.",
    adaData: Boolean(k),
    kartu: d.kartu,
    corong: d.corong.map(([label, n]) => ({ label: label as string, nilai: n as number })),
    tahap: k ? `Tahap terjauh pengunjung: ${tahapTerjauh(k)}. Lama rata-rata per kunjungan ${lamaKunjungan(k.durasi, k.sesi)} menit.` : "",
    semua: ukur.map((u) => ({ label: u[0], kini: nilai(u, k), lalu: nilai(u, sebelumK), sumber: u[3] })),
    catatan: d.peringatan,
    tujuh: {
      kolom: ["Tanggal", "Impressions", "Clicks", "Dari Google", "Pengguna", "Kunjungan", "Produk dilihat"],
      baris: d.terbaru.map((b) => [
        `${tglPendek(b.tanggal)}${b.final ? "" : " *"}`,
        ...[b.tayangan, b.klik, b.sesiOrganik, b.pengguna, b.sesi, b.event.view_item].map((n) => angka(n)),
      ]),
      keterangan: d.terbaru.some((b) => !b.final) ? "* angka Search Console masih sementara." : "",
    },
    rata:
      d.rata.sebelum || d.rata.sesudah
        ? {
            kolom: ["Rata-rata per hari", `Sebelum SEO On-Page${d.rata.sebelum ? ` (${d.rata.sebelum.hari} hari)` : ""}`, `Setelah SEO On-Page${d.rata.sesudah ? ` (${d.rata.sesudah.hari} hari)` : ""}`],
            baris: kolomRata.map(([l, kunci]) => [l, isiRata(d.rata.sebelum, kunci), isiRata(d.rata.sesudah, kunci)]),
          }
        : null,
    kaki:
      `Sumber: Google Search Console dan Google Analytics 4. Dibuat otomatis oleh website Jati Kembang pada ` +
      `${fmt({ day: "numeric", month: "long", year: "numeric" }).format(dibuat)} pukul ${jam(dibuat)} WIB` +
      `${m.terakhir ? `, memakai angka Google pukul ${jam(m.terakhir)} WIB` : ""}.`,
  };
}

