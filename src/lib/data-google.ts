import "server-only";
import { unstable_cache } from "next/cache";
import {
  bacaAkunLayanan,
  buatJwt,
  EVENT_GA4,
  rentangPencatatan,
  rentangPeriode,
  susunHarian,
  uraiGa4,
  uraiGsc,
  type AkunLayanan,
  type BarisHarian,
  type Periode,
  type RingkasGa4,
  type RingkasGsc,
} from "./google-inti";
import { bacaAkunTerhubung } from "./google-hubung";
import { propertiGsc } from "./seo";
import { ingat } from "./ingatan";

/*
 * [TAMBAHAN] Mengambil angka asli Google Search Console & Google Analytics 4 untuk panel Admin/Superadmin.
 * Website masuk ke Google memakai akun layanan (hanya baca) yang kuncinya disimpan di env GOOGLE_SA_JSON_B64.
 * Kunci hanya dibaca di server dan tidak pernah dikirim ke browser. Hasil disimpan 1 jam agar panel tetap cepat.
 */

export const TAG_DATA_GOOGLE = "data-google";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/analytics.readonly";
const BATAS_WAKTU = 10_000;

export type HasilLayanan<T> = { status: "ok"; data: T } | { status: "belum_terhubung" } | { status: "gagal"; pesan: string };
export type DataGoogle = {
  periode: Periode;
  gsc: HasilLayanan<RingkasGsc>;
  ga4: HasilLayanan<RingkasGa4>;
  emailAkun: string | null;
  diambil: string;
};

export function hariIniJakarta(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

const propertiGa4 = () => (process.env.GA4_PROPERTY_ID || "569459823").trim();

class GalatGoogle extends Error {}

/**
 * Sumber izin baca: akun Google yang dihubungkan Superadmin (diutamakan), atau kunci akun layanan.
 * Akun layanan baru saat ini tidak bisa ditambahkan ke Search Console/GA4 (bug Google), jadi jalur
 * "Hubungkan akun Google" menjadi cara utama.
 */
type Sumber = { jenis: "akun"; email: string; refreshToken: string } | { jenis: "layanan"; email: string; sa: AkunLayanan };

async function sumberIzin(): Promise<Sumber | null> {
  const akun = await bacaAkunTerhubung();
  if (akun && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    return { jenis: "akun", email: akun.email, refreshToken: akun.refreshToken };
  }
  const sa = bacaAkunLayanan(process.env.GOOGLE_SA_JSON_B64);
  return sa ? { jenis: "layanan", email: sa.client_email, sa } : null;
}

let tokenTersimpan: { kunci: string; nilai: string; habis: number } | null = null;
async function ambilToken(sumber: Sumber): Promise<string> {
  const kini = Math.floor(Date.now() / 1000);
  const kunci = `${sumber.jenis}:${sumber.email}:${sumber.jenis === "akun" ? sumber.refreshToken.slice(-12) : ""}`;
  if (tokenTersimpan && tokenTersimpan.kunci === kunci && tokenTersimpan.habis - 60 > kini) return tokenTersimpan.nilai;
  const body =
    sumber.jenis === "akun"
      ? new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: sumber.refreshToken,
          client_id: process.env.GOOGLE_CLIENT_ID!,
          client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        })
      : new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: buatJwt(sumber.sa, SCOPE, kini) });
  let res: Response;
  try {
    res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(BATAS_WAKTU),
    });
  } catch {
    throw new GalatGoogle("Google tidak menjawab. Coba lagi nanti.");
  }
  if (!res.ok) {
    throw new GalatGoogle(
      sumber.jenis === "akun"
        ? "Izin akun Google sudah dicabut atau kedaluwarsa. Superadmin perlu menekan Hubungkan akun Google lagi."
        : "Kunci akun layanan ditolak Google. Pasang ulang kuncinya.",
    );
  }
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenTersimpan = { kunci, nilai: j.access_token, habis: kini + j.expires_in };
  return j.access_token;
}

/**
 * [TAMBAHAN] Token akses akun Google yang dihubungkan Superadmin (bukan akun layanan), untuk menyimpan PDF rekap ke Google Drive.
 * null bila belum ada akun yang dihubungkan; melempar Error bila Google menolak izinnya.
 */
export async function tokenAkunGoogle(): Promise<{ token: string; email: string } | null> {
  const sumber = await sumberIzin();
  if (!sumber || sumber.jenis !== "akun") return null;
  return { token: await ambilToken(sumber), email: sumber.email };
}

async function kirim(url: string, token: string, body: object, layanan: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(BATAS_WAKTU),
    });
  } catch {
    throw new GalatGoogle(`${layanan} tidak menjawab. Coba lagi nanti.`);
  }
  if (res.status === 401 || res.status === 403) throw new GalatGoogle(`Akun Google yang terhubung tidak punya akses ke properti ${layanan}. Hubungkan ulang memakai akun pemilik properti.`);
  if (res.status === 404) throw new GalatGoogle(`Properti ${layanan} tidak ditemukan. Periksa pengaturan properti.`);
  if (!res.ok) throw new GalatGoogle(`${layanan} sedang bermasalah (kode ${res.status}). Coba lagi nanti.`);
  return res.json();
}

const ambilGsc = unstable_cache(
  async (situs: string, dari: string, sampai: string): Promise<RingkasGsc> => {
    const sumber = await sumberIzin();
    if (!sumber) throw new GalatGoogle("Akun Google belum dihubungkan.");
    const token = await ambilToken(sumber);
    const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(situs)}/searchAnalytics/query`;
    const dasar = { startDate: dari, endDate: sampai, dataState: "all" };
    const [total, harian, kueri, halaman] = await Promise.all([
      kirim(url, token, dasar, "Search Console"),
      kirim(url, token, { ...dasar, dimensions: ["date"], rowLimit: 100 }, "Search Console"),
      kirim(url, token, { ...dasar, dimensions: ["query"], rowLimit: 5 }, "Search Console"),
      kirim(url, token, { ...dasar, dimensions: ["page"], rowLimit: 5 }, "Search Console"),
    ]);
    return uraiGsc(total, harian, kueri, halaman);
  },
  ["google", "gsc"],
  { revalidate: 3600, tags: [TAG_DATA_GOOGLE] },
);

const ambilGa4 = unstable_cache(
  async (properti: string, dari: string, sampai: string): Promise<RingkasGa4> => {
    const sumber = await sumberIzin();
    if (!sumber) throw new GalatGoogle("Akun Google belum dihubungkan.");
    const token = await ambilToken(sumber);
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(properti)}:runReport`;
    const dateRanges = [{ startDate: dari, endDate: sampai }];
    const [umum, organik, event] = await Promise.all([
      kirim(url, token, { dateRanges, metrics: [{ name: "activeUsers" }, { name: "sessions" }] }, "Google Analytics"),
      kirim(
        url,
        token,
        {
          dateRanges,
          metrics: [{ name: "sessions" }],
          dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Organic Search" } } },
        },
        "Google Analytics",
      ),
      kirim(
        url,
        token,
        {
          dateRanges,
          dimensions: [{ name: "eventName" }],
          metrics: [{ name: "eventCount" }],
          dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...EVENT_GA4] } } },
        },
        "Google Analytics",
      ),
    ]);
    return uraiGa4(umum, organik, event);
  },
  ["google", "ga4"],
  { revalidate: 3600, tags: [TAG_DATA_GOOGLE] },
);

async function bungkus<T>(janji: Promise<T>): Promise<HasilLayanan<T>> {
  try {
    return { status: "ok", data: await janji };
  } catch (e) {
    return { status: "gagal", pesan: e instanceof GalatGoogle ? e.message : "Data Google gagal dimuat. Coba lagi nanti." };
  }
}

const GSC_KOSONG: RingkasGsc = { klik: 0, tayangan: 0, ctr: 0, posisi: 0, harian: [], kueri: [], halaman: [] };
const GA4_KOSONG: RingkasGa4 = uraiGa4(null, null, null);

/**
 * Data Google untuk panel. Hasil yang berhasil diingat 10 menit per periode, jadi berpindah tombol periode
 * (7 hari, 28 hari, sebelum/sesudah SEO) tidak menunggu Google lagi. Angka Search Console sendiri baru
 * diperbarui Google setiap beberapa jam, sehingga 10 menit tidak mengubah hasil penelitian.
 */
export async function ambilDataGoogle(kunciPeriode?: string): Promise<DataGoogle> {
  const periode = rentangPeriode(kunciPeriode, hariIniJakarta());
  return ingat(
    `data-google:${periode.kunci}:${periode.dari}:${periode.sampai}`,
    600,
    () => ambilDataGoogleLangsung(periode),
    (d) => d.gsc.status === "ok" && d.ga4.status === "ok",
  );
}

async function ambilDataGoogleLangsung(periode: Periode): Promise<DataGoogle> {
  const diambil = new Date().toISOString();
  const sumber = await sumberIzin();
  if (!sumber) return { periode, gsc: { status: "belum_terhubung" }, ga4: { status: "belum_terhubung" }, emailAkun: null, diambil };
  if (periode.belumMulai) {
    return { periode, gsc: { status: "ok", data: GSC_KOSONG }, ga4: { status: "ok", data: GA4_KOSONG }, emailAkun: sumber.email, diambil };
  }
  const [gsc, ga4] = await Promise.all([
    bungkus(ambilGsc(propertiGsc(), periode.dari, periode.sampai)),
    bungkus(ambilGa4(propertiGa4(), periode.dari, periode.sampai)),
  ]);
  return { periode, gsc, ga4, emailAkun: sumber.email, diambil };
}

export type HasilHarian =
  | { status: "ok"; baris: BarisHarian[]; dari: string; sampai: string }
  | { status: "belum_mulai" }
  | { status: "belum_terhubung" }
  | { status: "gagal"; pesan: string };

/**
 * Angka per tanggal sejak awal periode penelitian sampai kemarin (atau hari ini untuk rekap 23.55), langsung dari Google (tanpa cache),
 * untuk disimpan ke tabel catatan_google_harian oleh jadwal harian atau tombol "Ambil sekarang".
 */
export async function ambilHarianDariGoogle(opsi: { sampaiHariIni?: boolean } = {}): Promise<HasilHarian> {
  const hariIni = hariIniJakarta();
  const rentang = rentangPencatatan(hariIni, opsi.sampaiHariIni);
  if (!rentang) return { status: "belum_mulai" };
  const sumber = await sumberIzin();
  if (!sumber) return { status: "belum_terhubung" };
  try {
    const token = await ambilToken(sumber);
    const { dari, sampai } = rentang;
    const urlGsc = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(propertiGsc())}/searchAnalytics/query`;
    const urlGa4 = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertiGa4())}:runReport`;
    const dateRanges = [{ startDate: dari, endDate: sampai }];
    const tanggal = { name: "date" };
    const [gsc, umum, organik, event] = await Promise.all([
      kirim(urlGsc, token, { startDate: dari, endDate: sampai, dataState: "all", dimensions: ["date"], rowLimit: 100 }, "Search Console"),
      kirim(urlGa4, token, { dateRanges, dimensions: [tanggal], metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "userEngagementDuration" }, { name: "engagedSessions" }], limit: 100 }, "Google Analytics"),
      kirim(
        urlGa4,
        token,
        {
          dateRanges,
          dimensions: [tanggal],
          metrics: [{ name: "sessions" }],
          dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Organic Search" } } },
          limit: 100,
        },
        "Google Analytics",
      ),
      kirim(
        urlGa4,
        token,
        {
          dateRanges,
          dimensions: [tanggal, { name: "eventName" }],
          metrics: [{ name: "eventCount" }],
          dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...EVENT_GA4] } } },
          limit: 1000,
        },
        "Google Analytics",
      ),
    ]);
    return { status: "ok", baris: susunHarian(gsc, umum, organik, event, dari, sampai, hariIni), dari, sampai };
  } catch (e) {
    return { status: "gagal", pesan: e instanceof GalatGoogle ? e.message : "Data Google gagal dimuat. Coba lagi nanti." };
  }
}

/*
 * [TAMBAHAN] Angka langsung untuk panel (diperbarui tiap menit), terpisah dari catatan harian:
 * - GA4 Realtime: pengunjung aktif dan event dalam 30 menit terakhir, plus halaman yang sedang dibuka.
 * - GA4 hari ini: angka sementara sejak 00.00 WIB (Analytics memprosesnya dengan jeda beberapa menit).
 * - Search Console: hari terbaru yang sudah ada datanya. Search Console memang tidak punya data realtime;
 *   angkanya baru muncul sekitar 1–3 hari kemudian.
 * Catatan harian (tabel catatan_google_harian) tetap satu baris per hari dan tidak diubah di sini.
 */
export type DataLangsung = {
  status: "ok";
  aktif30Menit: number;
  event30Menit: RingkasGa4["event"];
  halamanAktif: { judul: string; dilihat: number }[];
  hariIni: RingkasGa4;
  tanggalHariIni: string;
  /** Tiga tanggal terbaru yang sudah ada di Search Console, urut dari yang lama. */
  gscTerbaru: { tanggal: string; klik: number; tayangan: number }[];
  /** Diisi bila Search Console gagal dibaca; angka Analytics tetap ditampilkan. */
  gscGagal: string | null;
  diambil: string;
};
export type HasilLangsung = DataLangsung | { status: "belum_terhubung" } | { status: "gagal"; pesan: string };

const ambilLangsungTersimpan = unstable_cache(
  async (properti: string, situs: string, hariIni: string): Promise<DataLangsung> => {
    const sumber = await sumberIzin();
    if (!sumber) throw new GalatGoogle("Akun Google belum dihubungkan.");
    const token = await ambilToken(sumber);
    const urlRealtime = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(properti)}:runRealtimeReport`;
    const urlGa4 = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(properti)}:runReport`;
    const urlGsc = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(situs)}/searchAnalytics/query`;
    const saringEvent = { filter: { fieldName: "eventName", inListFilter: { values: [...EVENT_GA4] } } };
    const dateRanges = [{ startDate: hariIni, endDate: hariIni }];
    const [rtUmum, rtEvent, rtHalaman, umum, organik, event, gsc] = await Promise.all([
      kirim(urlRealtime, token, { metrics: [{ name: "activeUsers" }] }, "Google Analytics"),
      kirim(urlRealtime, token, { dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], dimensionFilter: saringEvent }, "Google Analytics"),
      kirim(urlRealtime, token, { dimensions: [{ name: "unifiedScreenName" }], metrics: [{ name: "screenPageViews" }], limit: 5 }, "Google Analytics"),
      kirim(urlGa4, token, { dateRanges, metrics: [{ name: "activeUsers" }, { name: "sessions" }] }, "Google Analytics"),
      kirim(
        urlGa4,
        token,
        { dateRanges, metrics: [{ name: "sessions" }], dimensionFilter: { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { value: "Organic Search" } } } },
        "Google Analytics",
      ),
      kirim(urlGa4, token, { dateRanges, dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], dimensionFilter: saringEvent }, "Google Analytics"),
      // Lima hari terakhir; yang dipakai tanggal paling baru yang sudah punya data.
      kirim(urlGsc, token, { startDate: geserHari(hariIni, -5), endDate: hariIni, dataState: "all", dimensions: ["date"], rowLimit: 10 }, "Search Console").catch(
        (e: unknown) => new GalatGoogle(e instanceof GalatGoogle ? e.message : "Search Console gagal dibaca. Coba lagi nanti."),
      ),
    ]);
    const gscGagal = gsc instanceof GalatGoogle ? gsc.message : null;
    const realtime = uraiGa4(rtUmum, null, rtEvent);
    const halamanAktif = ((rtHalaman as { rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[] })?.rows ?? [])
      .map((r) => ({ judul: String(r.dimensionValues?.[0]?.value ?? "").slice(0, 120), dilihat: Number(r.metricValues?.[0]?.value ?? 0) || 0 }))
      .filter((h) => h.judul && h.judul !== "(not set)");
    const harianGsc = uraiGsc(null, gscGagal ? null : gsc, null, null).harian.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    return {
      status: "ok",
      aktif30Menit: realtime.pengguna,
      event30Menit: realtime.event,
      halamanAktif,
      hariIni: uraiGa4(umum, organik, event),
      tanggalHariIni: hariIni,
      gscTerbaru: harianGsc.slice(0, 3).reverse(),
      gscGagal,
      diambil: new Date().toISOString(),
    };
  },
  ["google", "langsung"],
  { revalidate: 60, tags: [TAG_DATA_GOOGLE] },
);

function geserHari(tgl: string, hari: number): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

export async function ambilDataLangsung(): Promise<HasilLangsung> {
  if (!(await sumberIzin())) return { status: "belum_terhubung" };
  try {
    return await ambilLangsungTersimpan(propertiGa4(), propertiGsc(), hariIniJakarta());
  } catch (e) {
    return { status: "gagal", pesan: e instanceof GalatGoogle ? e.message : "Data Google gagal dimuat. Coba lagi nanti." };
  }
}
