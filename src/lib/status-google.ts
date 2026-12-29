import "server-only";
import { getPengaturan } from "./data";
import { propertiGsc, siteUrl } from "./seo";

/*
 * [TAMBAHAN] Pemeriksaan koneksi Google Search Console & Google Analytics 4 untuk panel Admin/Superadmin.
 * Website memeriksa halamannya sendiri seperti yang dilihat Google: apakah tag verifikasi dan kode GA4
 * benar-benar ada di HTML, serta apakah sitemap.xml dan robots.txt dapat dibaca.
 * Status "terverifikasi" final tetap ditentukan Google di Search Console.
 */

export type Nada = "ok" | "perlu" | "gagal";
export type ItemStatus = { kunci: string; judul: string; nada: Nada; ket: string; tautan?: { href: string; label: string } };

async function ambil(url: string): Promise<{ status: number; teks: string } | null> {
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "JatiKembang-CekSEO" } });
    return { status: res.status, teks: await res.text() };
  } catch {
    return null;
  }
}

export function tautanGoogle(base = siteUrl()) {
  // resource_id harus sama dengan properti yang diverifikasi (properti domain: sc-domain:jatikembang.my.id)
  const properti = encodeURIComponent(propertiGsc() || `${base}/`);
  const halaman = encodeURIComponent(`${base}/`);
  return {
    searchConsole: `https://search.google.com/search-console?resource_id=${properti}`,
    sitemapGsc: `https://search.google.com/search-console/sitemaps?resource_id=${properti}`,
    analytics: "https://analytics.google.com/analytics/web/",
    richResults: `https://search.google.com/test/rich-results?url=${halaman}`,
    pageSpeed: `https://pagespeed.web.dev/analysis?url=${halaman}`,
    inspeksi: (url: string) => `https://search.google.com/search-console/inspect?resource_id=${properti}&id=${encodeURIComponent(url)}`,
  };
}

export async function cekKoneksiGoogle(): Promise<{ base: string; publik: boolean; item: ItemStatus[]; siap: number }> {
  const base = siteUrl();
  const publik = !/\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(base);
  const p = await getPengaturan();
  const t = tautanGoogle(base);
  const [beranda, sitemap, robots] = await Promise.all([ambil(`${base}/`), ambil(`${base}/sitemap.xml`), ambil(`${base}/robots.txt`)]);
  const html = beranda?.teks ?? "";
  const item: ItemStatus[] = [];

  item.push(
    publik
      ? { kunci: "domain", judul: "Alamat website publik", nada: "ok", ket: base }
      : {
          kunci: "domain",
          judul: "Alamat website publik",
          nada: "perlu",
          ket: `Masih ${base}. Google hanya dapat membaca website yang sudah di-hosting (SITE_URL diisi alamat hosting).`,
        },
  );

  const kode = p.google_site_verification;
  const tagAda = Boolean(kode) && html.includes('name="google-site-verification"') && html.includes(`content="${kode}"`);
  const viaDns = propertiGsc().startsWith("sc-domain:");
  item.push(
    !kode && viaDns
      ? { kunci: "gsc", judul: "Verifikasi Search Console", nada: "ok", ket: `Properti domain ${propertiGsc().slice(10)} diverifikasi lewat data DNS, jadi tag HTML tidak diperlukan.`, tautan: { href: t.searchConsole, label: "Buka Search Console" } }
      : !kode
      ? { kunci: "gsc", judul: "Tag verifikasi Search Console", nada: "perlu", ket: "Kode verifikasi belum diisi di Pengaturan website.", tautan: { href: t.searchConsole, label: "Buka Search Console" } }
      : tagAda
        ? { kunci: "gsc", judul: "Tag verifikasi Search Console", nada: "ok", ket: "Tag terpasang di beranda. Tekan Verifikasi di Search Console bila belum.", tautan: { href: t.searchConsole, label: "Buka Search Console" } }
        : { kunci: "gsc", judul: "Tag verifikasi Search Console", nada: "gagal", ket: beranda ? "Kode sudah diisi tetapi tag belum terbaca di beranda." : "Beranda tidak dapat dibuka untuk diperiksa." },
  );

  const ga = p.ga_measurement_id;
  const gaFormat = Boolean(ga && /^G-[A-Z0-9]{4,}$/.test(ga));
  item.push(
    !ga
      ? { kunci: "ga4", judul: "Kode Google Analytics 4", nada: "perlu", ket: "Measurement ID (G-…) belum diisi di Pengaturan website.", tautan: { href: t.analytics, label: "Buka Analytics" } }
      : !gaFormat
        ? { kunci: "ga4", judul: "Kode Google Analytics 4", nada: "gagal", ket: `"${ga}" bukan format Measurement ID (contoh G-AB12CD34EF).` }
        : html.includes(ga)
          ? { kunci: "ga4", judul: "Kode Google Analytics 4", nada: "ok", ket: `${ga} aktif di halaman pelanggan (kunjungan, view_item, add_to_cart, begin_checkout, purchase).`, tautan: { href: t.analytics, label: "Buka Analytics" } }
          : { kunci: "ga4", judul: "Kode Google Analytics 4", nada: "gagal", ket: beranda ? `${ga} belum terbaca di beranda.` : "Beranda tidak dapat dibuka untuk diperiksa." },
  );

  const jumlahUrl = (sitemap?.teks.match(/<loc>/g) ?? []).length;
  item.push(
    sitemap?.status === 200 && jumlahUrl > 0
      ? { kunci: "sitemap", judul: "Sitemap", nada: "ok", ket: `${jumlahUrl} halaman di ${base}/sitemap.xml. Kirim alamat ini di menu Sitemaps Search Console.`, tautan: { href: t.sitemapGsc, label: "Kirim sitemap" } }
      : { kunci: "sitemap", judul: "Sitemap", nada: "gagal", ket: "sitemap.xml tidak dapat dibaca." },
  );

  const robotsOk = robots?.status === 200 && robots.teks.includes(`Sitemap: ${base}/sitemap.xml`);
  item.push(
    robotsOk
      ? { kunci: "robots", judul: "robots.txt", nada: "ok", ket: "Mengizinkan halaman publik dan menunjuk ke sitemap; panel & transaksi tidak diindeks." }
      : { kunci: "robots", judul: "robots.txt", nada: "gagal", ket: "robots.txt tidak dapat dibaca atau belum menunjuk ke sitemap." },
  );

  return { base, publik, item, siap: item.filter((i) => i.nada === "ok").length };
}
