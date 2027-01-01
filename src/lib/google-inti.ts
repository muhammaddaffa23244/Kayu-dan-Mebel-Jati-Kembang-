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
export const PENELITIAN = {
  sebelum: { dari: "2026-12-28", sampai: "2027-01-13", label: "Periode sebelum SEO" },
  sesudah: { dari: "2027-01-14", sampai: "2027-01-27", label: "Periode sesudah SEO" },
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

/* ---------- Catatan harian otomatis (periode penelitian) ---------- */

export type FaseSeo = "sebelum" | "sesudah";
export type BarisHarian = {
  tanggal: string;
  fase: FaseSeo;
  klik: number;
  tayangan: number;
  posisi: number;
  pengguna: number;
  sesi: number;
  sesiOrganik: number;
  /** Total detik pengunjung aktif di halaman (GA4 userEngagementDuration); dibagi sesi = lama kunjungan rata-rata. */
  durasi: number;
  /** Sesi yang benar-benar dipakai: lebih dari 10 detik, membuka 2+ halaman, atau ada konversi (GA4 engagedSessions). */
  sesiAktif: number;
  event: Record<EventGa4, number>;
  /** Search Console baru final sekitar 3 hari setelah tanggalnya. */
  final: boolean;
};

export function faseTanggal(tgl: string): FaseSeo | null {
  if (tgl >= PENELITIAN.sebelum.dari && tgl <= PENELITIAN.sebelum.sampai) return "sebelum";
  if (tgl >= PENELITIAN.sesudah.dari && tgl <= PENELITIAN.sesudah.sampai) return "sesudah";
  return null;
}

/**
 * Hari yang dicatat: dari awal periode sebelum sampai kemarin, paling lambat akhir periode sesudah.
 * `sampaiHariIni` dipakai rekap pukul 23.55 WIB agar hari yang hampir selesai ikut tercatat (angka sementara).
 */
export function rentangPencatatan(hariIni: string, sampaiHariIni = false): { dari: string; sampai: string } | null {
  const akhir = sampaiHariIni ? hariIni : geserTanggal(hariIni, -1);
  if (akhir < PENELITIAN.sebelum.dari) return null;
  return { dari: PENELITIAN.sebelum.dari, sampai: akhir < PENELITIAN.sesudah.sampai ? akhir : PENELITIAN.sesudah.sampai };
}

const tglGa4 = (v: string | undefined) => (v && /^\d{8}$/.test(v) ? `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}` : "");

export function susunHarian(gsc: unknown, umum: unknown, organik: unknown, event: unknown, dari: string, sampai: string, hariIni: string): BarisHarian[] {
  const batasFinal = geserTanggal(hariIni, -3);
  const peta = new Map<string, BarisHarian>();
  for (let t = dari; t <= sampai; t = geserTanggal(t, 1)) {
    const fase = faseTanggal(t);
    if (!fase) continue;
    peta.set(t, {
      tanggal: t, fase, klik: 0, tayangan: 0, posisi: 0, pengguna: 0, sesi: 0, sesiOrganik: 0, durasi: 0, sesiAktif: 0,
      event: Object.fromEntries(EVENT_GA4.map((e) => [e, 0])) as Record<EventGa4, number>,
      final: t <= batasFinal,
    });
  }
  for (const r of barisGsc(gsc)) {
    const b = peta.get(r.keys?.[0] ?? "");
    if (b) Object.assign(b, { klik: n(r.clicks), tayangan: n(r.impressions), posisi: n(r.position) });
  }
  for (const r of barisGa4(umum)) {
    const b = peta.get(tglGa4(r.dimensionValues?.[0]?.value));
    if (b)
      Object.assign(b, {
        pengguna: n(r.metricValues?.[0]?.value),
        sesi: n(r.metricValues?.[1]?.value),
        durasi: Math.round(n(r.metricValues?.[2]?.value)),
        sesiAktif: n(r.metricValues?.[3]?.value),
      });
  }
  for (const r of barisGa4(organik)) {
    const b = peta.get(tglGa4(r.dimensionValues?.[0]?.value));
    if (b) b.sesiOrganik = n(r.metricValues?.[0]?.value);
  }
  for (const r of barisGa4(event)) {
    const b = peta.get(tglGa4(r.dimensionValues?.[0]?.value));
    const nama = r.dimensionValues?.[1]?.value as EventGa4 | undefined;
    if (b && nama && nama in b.event) b.event[nama] = n(r.metricValues?.[0]?.value);
  }
  return [...peta.values()];
}

export type RingkasFase = {
  hari: number; klik: number; tayangan: number; ctr: number; posisi: number;
  pengguna: number; sesi: number; sesiOrganik: number; durasi: number; sesiAktif: number; event: Record<EventGa4, number>;
};

/** Jumlah per fase. Posisi rata-rata ditimbang dengan tayangan, sama seperti cara Search Console menghitungnya. */
export function ringkasFase(baris: BarisHarian[], fase: FaseSeo): RingkasFase {
  const b = baris.filter((x) => x.fase === fase);
  const jumlah = (f: (x: BarisHarian) => number) => b.reduce((s, x) => s + f(x), 0);
  const klik = jumlah((x) => x.klik);
  const tayangan = jumlah((x) => x.tayangan);
  const bobot = jumlah((x) => x.posisi * x.tayangan);
  return {
    hari: b.length,
    klik,
    tayangan,
    ctr: tayangan > 0 ? klik / tayangan : 0,
    posisi: tayangan > 0 ? Math.round((bobot / tayangan) * 100) / 100 : 0,
    pengguna: jumlah((x) => x.pengguna),
    sesi: jumlah((x) => x.sesi),
    sesiOrganik: jumlah((x) => x.sesiOrganik),
    durasi: jumlah((x) => x.durasi),
    sesiAktif: jumlah((x) => x.sesiAktif),
    event: Object.fromEntries(EVENT_GA4.map((e) => [e, jumlah((x) => x.event[e])])) as Record<EventGa4, number>,
  };
}
