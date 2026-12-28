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
import { siteUrl } from "./seo";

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

function propertiGsc(): string {
  if (process.env.GSC_PROPERTY) return process.env.GSC_PROPERTY.trim();
  try {
    return `sc-domain:${new URL(siteUrl()).hostname.replace(/^www\./, "")}`;
  } catch {
    return "";
  }
}
const propertiGa4 = () => (process.env.GA4_PROPERTY_ID || "569459823").trim();

class GalatGoogle extends Error {}

let tokenTersimpan: { nilai: string; habis: number } | null = null;
async function ambilToken(sa: AkunLayanan): Promise<string> {
  const kini = Math.floor(Date.now() / 1000);
  if (tokenTersimpan && tokenTersimpan.habis - 60 > kini) return tokenTersimpan.nilai;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: buatJwt(sa, SCOPE, kini) }),
    cache: "no-store",
    signal: AbortSignal.timeout(BATAS_WAKTU),
  });
  if (!res.ok) throw new GalatGoogle("Kunci akun layanan ditolak Google. Pasang ulang kuncinya.");
  const j = (await res.json()) as { access_token: string; expires_in: number };
  tokenTersimpan = { nilai: j.access_token, habis: kini + j.expires_in };
  return j.access_token;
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
  if (res.status === 401 || res.status === 403) throw new GalatGoogle(`Akun layanan belum diberi akses di ${layanan}.`);
  if (res.status === 404) throw new GalatGoogle(`Properti ${layanan} tidak ditemukan. Periksa pengaturan properti.`);
  if (!res.ok) throw new GalatGoogle(`${layanan} sedang bermasalah (kode ${res.status}). Coba lagi nanti.`);
  return res.json();
}

const ambilGsc = unstable_cache(
  async (situs: string, dari: string, sampai: string): Promise<RingkasGsc> => {
    const sa = bacaAkunLayanan(process.env.GOOGLE_SA_JSON_B64);
    if (!sa) throw new GalatGoogle("Akun layanan belum dipasang.");
    const token = await ambilToken(sa);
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
    const sa = bacaAkunLayanan(process.env.GOOGLE_SA_JSON_B64);
    if (!sa) throw new GalatGoogle("Akun layanan belum dipasang.");
    const token = await ambilToken(sa);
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

export async function ambilDataGoogle(kunciPeriode?: string): Promise<DataGoogle> {
  const periode = rentangPeriode(kunciPeriode, hariIniJakarta());
  const diambil = new Date().toISOString();
  const sa = bacaAkunLayanan(process.env.GOOGLE_SA_JSON_B64);
  if (!sa) return { periode, gsc: { status: "belum_terhubung" }, ga4: { status: "belum_terhubung" }, emailAkun: null, diambil };
  if (periode.belumMulai) {
    return { periode, gsc: { status: "ok", data: GSC_KOSONG }, ga4: { status: "ok", data: GA4_KOSONG }, emailAkun: sa.client_email, diambil };
  }
  const [gsc, ga4] = await Promise.all([
    bungkus(ambilGsc(propertiGsc(), periode.dari, periode.sampai)),
    bungkus(ambilGa4(propertiGa4(), periode.dari, periode.sampai)),
  ]);
  return { periode, gsc, ga4, emailAkun: sa.client_email, diambil };
}

export type HasilHarian =
  | { status: "ok"; baris: BarisHarian[]; dari: string; sampai: string }
  | { status: "belum_mulai" }
  | { status: "belum_terhubung" }
  | { status: "gagal"; pesan: string };

/**
 * Angka per tanggal sejak awal periode penelitian sampai kemarin, langsung dari Google (tanpa cache),
 * untuk disimpan ke tabel catatan_google_harian oleh jadwal harian atau tombol "Ambil sekarang".
 */
export async function ambilHarianDariGoogle(): Promise<HasilHarian> {
  const hariIni = hariIniJakarta();
  const rentang = rentangPencatatan(hariIni);
  if (!rentang) return { status: "belum_mulai" };
  const sa = bacaAkunLayanan(process.env.GOOGLE_SA_JSON_B64);
  if (!sa) return { status: "belum_terhubung" };
  try {
    const token = await ambilToken(sa);
    const { dari, sampai } = rentang;
    const urlGsc = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(propertiGsc())}/searchAnalytics/query`;
    const urlGa4 = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertiGa4())}:runReport`;
    const dateRanges = [{ startDate: dari, endDate: sampai }];
    const tanggal = { name: "date" };
    const [gsc, umum, organik, event] = await Promise.all([
      kirim(urlGsc, token, { startDate: dari, endDate: sampai, dataState: "all", dimensions: ["date"], rowLimit: 100 }, "Search Console"),
      kirim(urlGa4, token, { dateRanges, dimensions: [tanggal], metrics: [{ name: "activeUsers" }, { name: "sessions" }], limit: 100 }, "Google Analytics"),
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
