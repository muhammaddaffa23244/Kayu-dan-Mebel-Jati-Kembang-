import { createSign } from "node:crypto";

/*
 * [TAMBAHAN] Bagian murni penghubung Google Search Console & Google Analytics 4:
 * membaca kunci akun layanan, membuat token masuk (JWT), menghitung periode, dan
 * menguraikan jawaban API Google. Tidak memanggil jaringan, sehingga bisa diuji dengan `node --test`.
 */

export type AkunLayanan = { client_email: string; private_key: string };

export function bacaAkunLayanan(b64: string | undefined): AkunLayanan | null {
  if (!b64) return null;
  try {
    const o = JSON.parse(Buffer.from(b64.trim(), "base64").toString("utf8"));
    if (o?.type !== "service_account" || typeof o.client_email !== "string" || typeof o.private_key !== "string") return null;
    return { client_email: o.client_email, private_key: o.private_key };
  } catch {
    return null;
  }
}

const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");

export function buatJwt(sa: AkunLayanan, scope: string, nowSec: number): string {
  const kepala = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const isi = b64url(
    JSON.stringify({ iss: sa.client_email, scope, aud: "https://oauth2.googleapis.com/token", iat: nowSec, exp: nowSec + 3600 }),
  );
  const tanda = createSign("RSA-SHA256")
    .update(`${kepala}.${isi}`)
    .sign(sa.private_key.replace(/\\n/g, "\n"));
  return `${kepala}.${isi}.${b64url(tanda)}`;
}

export type KunciPeriode = "7h" | "28h" | "90h" | "sebelum" | "sesudah";
export type Periode = { kunci: KunciPeriode; dari: string; sampai: string; label: string; belumMulai: boolean };

/** Periode penelitian skripsi (sebelum dan sesudah penerapan SEO On-Page). */
const PENELITIAN = {
  sebelum: { dari: "2026-12-29", sampai: "2027-01-11", label: "Periode sebelum SEO" },
  sesudah: { dari: "2027-01-12", sampai: "2027-01-25", label: "Periode sesudah SEO" },
} as const;
const HARI = { "7h": 7, "28h": 28, "90h": 90 } as const;

function geserTanggal(tgl: string, hari: number): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + hari);
  return d.toISOString().slice(0, 10);
}

export function rentangPeriode(kunci: string | undefined, hariIni: string): Periode {
  if (kunci === "sebelum" || kunci === "sesudah") {
    const p = PENELITIAN[kunci];
    const belumMulai = p.dari > hariIni;
    // Periode yang belum dimulai tetap menampilkan rentang penuhnya; yang sedang berjalan dipotong sampai hari ini.
    return { kunci, dari: p.dari, sampai: belumMulai || p.sampai < hariIni ? p.sampai : hariIni, label: p.label, belumMulai };
  }
  const k: keyof typeof HARI = kunci === "7h" || kunci === "90h" ? kunci : "28h";
  return { kunci: k, dari: geserTanggal(hariIni, -(HARI[k] - 1)), sampai: hariIni, label: `${HARI[k]} hari terakhir`, belumMulai: false };
}

export type BarisGsc = { kunci: string; klik: number; tayangan: number; posisi: number };
export type RingkasGsc = {
  klik: number;
  tayangan: number;
  ctr: number;
  posisi: number;
  harian: { tanggal: string; klik: number; tayangan: number }[];
  kueri: BarisGsc[];
  halaman: BarisGsc[];
};

type BarisMentahGsc = { keys?: string[]; clicks?: number; impressions?: number; position?: number };
const barisGsc = (body: unknown): BarisMentahGsc[] => {
  const rows = (body as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? (rows as BarisMentahGsc[]) : [];
};
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export function uraiGsc(total: unknown, harian: unknown, kueri: unknown, halaman: unknown): RingkasGsc {
  const t = barisGsc(total)[0];
  const klik = n(t?.clicks);
  const tayangan = n(t?.impressions);
  const daftar = (body: unknown): BarisGsc[] =>
    barisGsc(body).map((r) => ({ kunci: r.keys?.[0] ?? "", klik: n(r.clicks), tayangan: n(r.impressions), posisi: n(r.position) }));
  return {
    klik,
    tayangan,
    ctr: tayangan > 0 ? klik / tayangan : 0,
    posisi: n(t?.position),
    harian: barisGsc(harian).map((r) => ({ tanggal: r.keys?.[0] ?? "", klik: n(r.clicks), tayangan: n(r.impressions) })),
    kueri: daftar(kueri),
    halaman: daftar(halaman),
  };
}

export const EVENT_GA4 = ["page_view", "view_item", "add_to_cart", "begin_checkout", "purchase"] as const;
export type EventGa4 = (typeof EVENT_GA4)[number];
export type RingkasGa4 = { pengguna: number; sesi: number; sesiOrganik: number; event: Record<EventGa4, number> };

type BarisMentahGa4 = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
const barisGa4 = (body: unknown): BarisMentahGa4[] => {
  const rows = (body as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? (rows as BarisMentahGa4[]) : [];
};

export function uraiGa4(umum: unknown, organik: unknown, event: unknown): RingkasGa4 {
  const u = barisGa4(umum)[0]?.metricValues ?? [];
  const hitung = Object.fromEntries(EVENT_GA4.map((e) => [e, 0])) as Record<EventGa4, number>;
  for (const r of barisGa4(event)) {
    const nama = r.dimensionValues?.[0]?.value as EventGa4 | undefined;
    if (nama && nama in hitung) hitung[nama] = n(r.metricValues?.[0]?.value);
  }
  return {
    pengguna: n(u[0]?.value),
    sesi: n(u[1]?.value),
    sesiOrganik: n(barisGa4(organik)[0]?.metricValues?.[0]?.value),
    event: hitung,
  };
}
