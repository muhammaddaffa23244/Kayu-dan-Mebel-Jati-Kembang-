import type { BarisHarian } from "./google-inti";

/*
 * [TAMBAHAN] Isi email rekap harian penelitian SEO (tanpa akses jaringan/database, mudah diuji).
 * Dipakai src/lib/rekap-email.ts setiap pagi: angka kemarin, perbandingan dengan hari sebelumnya,
 * 7 hari terakhir, rata-rata per hari tiap periode, dan pengingat tanggal penting.
 */

type Rentang = { dari: string; sampai: string };
export type MasukanRekap = {
  baris: BarisHarian[];
  hariIni: string;
  periode: { sebelum: Rentang; sesudah: Rentang };
  /** Waktu pengambilan data terakhir dari Google. */
  terakhir: Date | null;
  /** Waktu konten SEO dipublikasikan (null bila masih draf). */
  terbitSeo: Date | null;
  /** Peringatan tambahan, mis. pengambilan data pagi ini gagal. */
  peringatan: string[];
  urlPanel: string;
  /** Tautan PDF rekap yang tersimpan di Google Drive (null bila belum tersimpan). */
  tautanPdf?: string | null;
  /** PDF rekap ikut dilampirkan di email. */
  lampiranPdf?: boolean;
};
export type IsiRekap = { subjek: string; html: string; teks: string };

const TZ = "Asia/Jakarta";
const keDate = (t: string) => new Date(`${t}T12:00:00+07:00`);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: TZ, ...o });
export const tglPanjang = (t: string) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(keDate(t));
export const tglPendek = (t: string) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(keDate(t));
export const tglJudul = (t: string) => fmt({ day: "numeric", month: "short" }).format(keDate(t));
export const jam = (d: Date) => fmt({ hour: "2-digit", minute: "2-digit" }).format(d).replace(":", ".");
export const angka = (n: number, desimal = 0) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: desimal, minimumFractionDigits: 0 }).format(n);
export const lamaKunjungan = (durasi: number, sesi: number) => {
  if (sesi <= 0) return "-";
  const d = Math.round(durasi / sesi);
  return `${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}`;
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function geserHari(t: string, n: number): string {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const selisihHari = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/** Hari terakhir email dikirim: tiga hari setelah periode sesudah berakhir, saat angka Search Console sudah lengkap. */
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

/** Pengingat sesuai tanggal: menjelang dan sesudah publikasi SEO, serta akhir penelitian. */
export function pengingat(m: Pick<MasukanRekap, "hariIni" | "periode" | "terbitSeo">): string[] {
  const { hariIni, periode, terbitSeo } = m;
  const out: string[] = [];
  const sisaSebelum = selisihHari(hariIni, periode.sebelum.sampai);
  if (hariIni <= periode.sebelum.sampai) {
    out.push("Periode sebelum SEO: jangan ubah nama produk, foto, harga, deskripsi, atau konten SEO di website.");
    if (sisaSebelum === 0) out.push("Besok pukul 00.00 WIB konten SEO terbit otomatis. Tidak perlu menekan apa pun.");
    else if (sisaSebelum > 0 && sisaSebelum <= 3) out.push(`${sisaSebelum + 1} hari lagi konten SEO terbit otomatis (14 Januari 2027, 00.00 WIB).`);
  }
  if (hariIni >= periode.sesudah.dari && hariIni <= geserHari(periode.sesudah.dari, 1)) {
    out.push(
      terbitSeo
        ? `Konten SEO sudah terbit pada ${fmt({ day: "numeric", month: "long" }).format(terbitSeo)} pukul ${jam(terbitSeo)} WIB. Periode sesudah SEO berjalan sampai 27 Januari 2027.`
        : "Konten SEO belum terbit. Buka Admin > Konten SEO lalu tekan Publikasikan semua draf.",
    );
  }
  if (hariIni > periode.sesudah.dari && hariIni <= periode.sesudah.sampai) {
    out.push("Periode sesudah SEO: biarkan konten SEO apa adanya sampai 27 Januari 2027.");
  }
  if (hariIni > periode.sesudah.sampai) {
    out.push(
      hariIni >= batasKirim(periode)
        ? "Ini email rekap terakhir. Angka Search Console sudah lengkap: unduh CSV catatan harian di Superadmin > Monitoring SEO untuk lampiran skripsi."
        : "Penelitian selesai 27 Januari. Angka Search Console masih bisa bertambah sampai 30 Januari; email rekap terakhir dikirim tanggal itu.",
    );
  }
  return out;
}

export const BARIS_TABEL = 7;

/** Angka rekap satu hari (hari sebelum `hariIni`), dipakai bersama oleh email dan PDF. */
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
  const ingat = pengingat(m);

  const fase = k?.fase ?? (kemarin >= m.periode.sesudah.dari ? "sesudah" : "sebelum");
  const rentang = m.periode[fase];
  const hariKe = selisihHari(rentang.dari, kemarin) + 1;
  const totalHari = selisihHari(rentang.dari, rentang.sampai) + 1;
  const namaFase = fase === "sebelum" ? "sebelum SEO" : "sesudah SEO";
  const keterangan = hariKe >= 1 && hariKe <= totalHari ? `Periode ${namaFase}, hari ke-${hariKe} dari ${totalHari}` : `Periode ${namaFase}`;

  const subjek = k
    ? `Rekap Jati Kembang ${tglJudul(kemarin)}: ${k.pengguna} pengguna, ${k.sesi} kunjungan, ${k.klik} klik Google`
    : `Rekap Jati Kembang ${tglJudul(kemarin)}: data belum lengkap`;

  // --- Angka utama kemarin + selisih dengan hari sebelumnya
  const kartu: { label: string; nilai: string; banding: string }[] = k
    ? [
        ["Pengguna", k.pengguna, sebelumK?.pengguna],
        ["Kunjungan", k.sesi, sebelumK?.sesi],
        ["Dari Google", k.sesiOrganik, sebelumK?.sesiOrganik],
        ["Tayangan Google", k.tayangan, sebelumK?.tayangan],
        ["Klik Google", k.klik, sebelumK?.klik],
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
  return { kemarin, k, sebelumK, terbaru, rata, peringatan, ingat, keterangan, subjek, kartu, corong };
}
export type DataRekap = ReturnType<typeof dataRekap>;

export function susunRekap(m: MasukanRekap): IsiRekap {
  const { kemarin, k, terbaru, rata, peringatan, ingat, keterangan, subjek, kartu, corong } = dataRekap(m);

  // ---------------- Teks biasa
  const t: string[] = [];
  t.push(`Rekap ${tglPanjang(kemarin)}`, keterangan, "");
  if (k) {
    for (const c of kartu) t.push(`${c.label}: ${c.nilai}${c.banding ? ` (${c.banding} dari hari sebelumnya)` : ""}`);
    t.push(`Lama rata-rata per kunjungan: ${lamaKunjungan(k.durasi, k.sesi)} menit`);
    t.push(`Tahap terjauh: ${tahapTerjauh(k)}`);
    t.push(`Alur: ${corong.map(([l, n]) => `${l} ${n}`).join(" > ")}`);
    if (!k.final) t.push("Angka Search Console masih sementara, biasanya lengkap 2-3 hari kemudian.");
  }
  if (peringatan.length) t.push("", "Perlu dicek:", ...peringatan.map((p) => `- ${p}`));
  if (ingat.length) t.push("", "Pengingat:", ...ingat.map((p) => `- ${p}`));
  t.push("", `${BARIS_TABEL} hari terakhir (tanggal | pengguna | kunjungan | dari Google | tayangan | klik | produk dilihat):`);
  for (const b of terbaru) t.push(`${tglPendek(b.tanggal)} | ${b.pengguna} | ${b.sesi} | ${b.sesiOrganik} | ${b.tayangan} | ${b.klik} | ${b.event.view_item}${b.final ? "" : " (sementara)"}`);
  for (const [f, r] of Object.entries(rata)) {
    if (r) t.push("", `Rata-rata per hari ${f} SEO (${r.hari} hari): ${angka(r.pengguna, 1)} pengguna, ${angka(r.sesi, 1)} kunjungan, ${angka(r.organik, 1)} dari Google, ${angka(r.tayangan, 1)} tayangan, ${angka(r.klik, 1)} klik, ${angka(r.produk, 1)} produk dilihat.`);
  }
  if (m.lampiranPdf) t.push("", "PDF rekap hari ini terlampir di email ini.");
  if (m.tautanPdf) t.push(`PDF di Google Drive: ${m.tautanPdf}`);
  t.push("", `Panel lengkap: ${m.urlPanel}`, "", "Website Jati Kembang mengirim email ini setiap pagi sampai 30 Januari 2027.");

  // ---------------- HTML (gaya inline agar tampil sama di Gmail HP dan laptop)
  const warna = { tua: "#2b1d12", kayu: "#6e4523", madu: "#c8892b", krem: "#fbf7f1", garis: "#eadbc8", abu: "#6b5f55" };
  const sel = `padding:8px 10px;border-bottom:1px solid ${warna.garis};font-size:13px;text-align:right;white-space:nowrap`;
  const selKiri = sel.replace("text-align:right", "text-align:left");
  const h: string[] = [];
  h.push(`<!doctype html><html lang="id"><body style="margin:0;background:${warna.krem};font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:${warna.tua}">`);
  h.push(`<div style="max-width:600px;margin:0 auto;padding:24px 16px">`);
  h.push(`<p style="margin:0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${warna.kayu}">Jati Kembang · rekap harian SEO</p>`);
  h.push(`<h1 style="margin:6px 0 2px;font-size:22px;line-height:1.3">${esc(tglPanjang(kemarin))}</h1>`);
  h.push(`<p style="margin:0 0 18px;font-size:14px;color:${warna.abu}">${esc(keterangan)}</p>`);

  if (k) {
    h.push(`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:separate;border-spacing:0 0"><tr>`);
    kartu.forEach((c, i) => {
      if (i === 3) h.push(`</tr><tr>`);
      h.push(
        `<td width="33%" style="padding:4px"><div style="background:#fff;border:1px solid ${warna.garis};border-radius:12px;padding:12px">` +
          `<div style="font-size:12px;color:${warna.abu}">${esc(c.label)}</div>` +
          `<div style="font-size:24px;font-weight:700;line-height:1.2;margin-top:2px">${c.nilai}</div>` +
          `<div style="font-size:11px;color:${warna.abu};min-height:14px">${c.banding ? `${esc(c.banding)} dari hari sebelumnya` : "&nbsp;"}</div>` +
          `</div></td>`,
      );
    });
    h.push(`</tr></table>`);

    h.push(`<div style="background:#fff;border:1px solid ${warna.garis};border-radius:12px;padding:14px 16px;margin-top:12px">`);
    h.push(`<p style="margin:0 0 8px;font-size:14px"><b>Tahap terjauh pengunjung:</b> ${esc(tahapTerjauh(k))} · lama rata-rata per kunjungan ${lamaKunjungan(k.durasi, k.sesi)} menit</p>`);
    const maks = Math.max(1, ...corong.map(([, n]) => n as number));
    for (const [l, n] of corong) {
      const lebar = Math.max(2, Math.round(((n as number) / maks) * 100));
      h.push(
        `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:4px 0"><tr>` +
          `<td width="34%" style="font-size:13px;color:${warna.abu}">${esc(l as string)}</td>` +
          `<td><div style="background:${warna.garis};border-radius:6px;height:10px"><div style="width:${lebar}%;background:${warna.madu};border-radius:6px;height:10px"></div></div></td>` +
          `<td width="40" style="font-size:13px;text-align:right;font-weight:600">${n}</td></tr></table>`,
      );
    }
    if (!k.final) h.push(`<p style="margin:8px 0 0;font-size:12px;color:${warna.abu}">Angka Search Console masih sementara, biasanya lengkap 2–3 hari kemudian. Email berikutnya memakai angka terbaru.</p>`);
    h.push(`</div>`);
  }

  const kotak = (judul: string, isi: string[], latar: string, tepi: string) =>
    isi.length
      ? `<div style="background:${latar};border:1px solid ${tepi};border-radius:12px;padding:12px 16px;margin-top:12px"><p style="margin:0 0 4px;font-size:14px;font-weight:700">${judul}</p>` +
        isi.map((p) => `<p style="margin:4px 0;font-size:13px;line-height:1.5">${esc(p)}</p>`).join("") +
        `</div>`
      : "";
  h.push(kotak("Perlu dicek", peringatan, "#fff4e5", "#f0c98a"));
  h.push(kotak("Pengingat", ingat, "#f4eadc", warna.garis));

  h.push(`<h2 style="margin:22px 0 8px;font-size:16px">${BARIS_TABEL} hari terakhir</h2>`);
  h.push(`<div style="background:#fff;border:1px solid ${warna.garis};border-radius:12px;overflow:hidden"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">`);
  // 7 kolom harus muat di layar HP 360px: judul pendek, sel rapat, tanggal ringkas.
  const rapat = `padding:7px 5px;border-bottom:1px solid ${warna.garis};font-size:12px;text-align:right;white-space:nowrap`;
  const rapatKiri = rapat.replace("text-align:right", "text-align:left") + ";padding-left:10px";
  h.push(
    `<tr style="background:${warna.krem}">${["Tgl", "Pengguna", "Kunjungan", "Google", "Tayang", "Klik", "Produk"]
      .map((x, i) => `<th style="${i ? rapat : rapatKiri};font-weight:600;color:${warna.abu};font-size:11px">${x}</th>`)
      .join("")}</tr>`,
  );
  for (const b of terbaru) {
    h.push(
      `<tr><td style="${rapatKiri}">${esc(tglJudul(b.tanggal))}${b.final ? "" : "*"}</td>` +
        [b.pengguna, b.sesi, b.sesiOrganik, b.tayangan, b.klik, b.event.view_item].map((n) => `<td style="${rapat}">${n}</td>`).join("") +
        `</tr>`,
    );
  }
  if (terbaru.length === 0) h.push(`<tr><td colspan="7" style="${rapatKiri}">Belum ada catatan.</td></tr>`);
  h.push(`</table></div>`);
  h.push(
    `<p style="margin:6px 0 0;font-size:11px;color:${warna.abu};line-height:1.5">Google = kunjungan dari pencarian Google. Tayang = berapa kali website muncul di hasil Google. ` +
      `${terbaru.some((b) => !b.final) ? "* angka Search Console masih sementara." : ""}</p>`,
  );

  if (rata.sebelum || rata.sesudah) {
    h.push(`<h2 style="margin:22px 0 8px;font-size:16px">Rata-rata per hari</h2>`);
    h.push(`<div style="background:#fff;border:1px solid ${warna.garis};border-radius:12px;overflow:hidden"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">`);
    h.push(`<tr style="background:${warna.krem}"><th style="${selKiri};font-size:12px;color:${warna.abu}">Angka</th><th style="${sel};font-size:12px;color:${warna.abu}">Sebelum SEO${rata.sebelum ? ` (${rata.sebelum.hari} hari)` : ""}</th><th style="${sel};font-size:12px;color:${warna.abu}">Sesudah SEO${rata.sesudah ? ` (${rata.sesudah.hari} hari)` : ""}</th></tr>`);
    const kolom: [string, keyof RataRata][] = [
      ["Pengguna", "pengguna"], ["Kunjungan", "sesi"], ["Dari Google", "organik"], ["Tayangan Google", "tayangan"],
      ["Klik Google", "klik"], ["Halaman dibuka", "halaman"], ["Produk dilihat", "produk"],
    ];
    for (const [l, kunci] of kolom) {
      const isi = (r: RataRata | null) => (r ? angka(r[kunci], 1) : "–");
      h.push(`<tr><td style="${selKiri}">${l}</td><td style="${sel}">${isi(rata.sebelum)}</td><td style="${sel}">${isi(rata.sesudah)}</td></tr>`);
    }
    h.push(`</table></div>`);
  }

  const tombol = (href: string, label: string, utama: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;margin:0 8px 8px 0;background:${utama ? warna.tua : "#fff"};color:${utama ? "#fff" : warna.tua};border:1px solid ${warna.tua};text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:999px">${label}</a>`;
  h.push(`<p style="margin:22px 0 0">${m.tautanPdf ? tombol(m.tautanPdf, "Buka PDF di Google Drive", true) : ""}${tombol(m.urlPanel, "Buka Monitoring SEO", !m.tautanPdf)}</p>`);
  if (m.lampiranPdf) h.push(`<p style="margin:4px 0 0;font-size:12px;color:${warna.abu}">PDF rekap hari ini juga terlampir di email ini.</p>`);
  h.push(`<p style="margin:18px 0 0;font-size:12px;color:${warna.abu};line-height:1.5">Website Jati Kembang mengirim email ini setiap pagi sampai 30 Januari 2027${m.terakhir ? `, memakai angka Google pukul ${jam(m.terakhir)} WIB` : ""}. Untuk menghentikannya, putuskan akun Google di Monitoring SEO.</p>`);
  h.push(`</div></body></html>`);

  return { subjek, html: h.join(""), teks: t.join("\n") };
}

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
  type Ukur = [string, (b: BarisHarian) => number, (n: number) => string, string, ((b: BarisHarian) => boolean)?];
  const ukur: Ukur[] = [
    ["Tayangan di Google", (b) => b.tayangan, (n) => angka(n), "Search Console"],
    ["Klik dari Google", (b) => b.klik, (n) => angka(n), "Search Console"],
    ["CTR", (b) => (b.tayangan > 0 ? (b.klik / b.tayangan) * 100 : 0), persen, "Search Console", (b) => b.tayangan > 0],
    ["Posisi rata-rata", (b) => b.posisi, (n) => angka(n, 1), "Search Console", (b) => b.tayangan > 0],
    ["Pengguna", (b) => b.pengguna, (n) => angka(n), "Analytics"],
    ["Semua kunjungan", (b) => b.sesi, (n) => angka(n), "Analytics"],
    ["Kunjungan dari Google", (b) => b.sesiOrganik, (n) => angka(n), "Analytics"],
    ["Halaman dibuka", (b) => b.event.page_view, (n) => angka(n), "Analytics"],
    ["Lama kunjungan rata-rata (menit)", (b) => b.durasi, () => "", "Analytics", (b) => b.sesi > 0],
    ["Sesi aktif", (b) => (b.sesi > 0 ? (b.sesiAktif / b.sesi) * 100 : 0), persen, "Analytics", (b) => b.sesi > 0],
    ["Produk dilihat", (b) => b.event.view_item, (n) => angka(n), "Analytics"],
    ["Masuk keranjang", (b) => b.event.add_to_cart, (n) => angka(n), "Analytics"],
    ["Mulai checkout", (b) => b.event.begin_checkout, (n) => angka(n), "Analytics"],
    ["Pembelian", (b) => b.event.purchase, (n) => angka(n), "Analytics"],
  ];
  const nilai = (u: Ukur, b: BarisHarian | null) => {
    if (!b) return "-";
    if (u[4] && !u[4](b)) return "-";
    if (u[0].startsWith("Lama")) return lamaKunjungan(b.durasi, b.sesi);
    return u[2](u[1](b));
  };
  const kolomRata: [string, keyof RataRata][] = [
    ["Pengguna", "pengguna"], ["Kunjungan", "sesi"], ["Dari Google", "organik"], ["Tayangan Google", "tayangan"],
    ["Klik Google", "klik"], ["Halaman dibuka", "halaman"], ["Produk dilihat", "produk"],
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
        : "Angka Search Console masih sementara (biasanya lengkap 2-3 hari kemudian). PDF ini diperbarui otomatis setelah angkanya final.",
    adaData: Boolean(k),
    kartu: d.kartu,
    corong: d.corong.map(([label, n]) => ({ label: label as string, nilai: n as number })),
    tahap: k ? `Tahap terjauh pengunjung: ${tahapTerjauh(k)}. Lama rata-rata per kunjungan ${lamaKunjungan(k.durasi, k.sesi)} menit.` : "",
    semua: ukur.map((u) => ({ label: u[0], kini: nilai(u, k), lalu: nilai(u, sebelumK), sumber: u[3] })),
    catatan: d.peringatan,
    tujuh: {
      kolom: ["Tanggal", "Pengguna", "Kunjungan", "Dari Google", "Tayangan", "Klik", "Produk dilihat"],
      baris: d.terbaru.map((b) => [
        `${tglPendek(b.tanggal)}${b.final ? "" : " *"}`,
        ...[b.pengguna, b.sesi, b.sesiOrganik, b.tayangan, b.klik, b.event.view_item].map((n) => angka(n)),
      ]),
      keterangan: d.terbaru.some((b) => !b.final) ? "* angka Search Console masih sementara." : "",
    },
    rata:
      d.rata.sebelum || d.rata.sesudah
        ? {
            kolom: ["Rata-rata per hari", `Sebelum SEO${d.rata.sebelum ? ` (${d.rata.sebelum.hari} hari)` : ""}`, `Sesudah SEO${d.rata.sesudah ? ` (${d.rata.sesudah.hari} hari)` : ""}`],
            baris: kolomRata.map(([l, kunci]) => [l, isiRata(d.rata.sebelum, kunci), isiRata(d.rata.sesudah, kunci)]),
          }
        : null,
    kaki:
      `Sumber: Google Search Console dan Google Analytics 4. Dibuat otomatis oleh website Jati Kembang pada ` +
      `${fmt({ day: "numeric", month: "long", year: "numeric" }).format(dibuat)} pukul ${jam(dibuat)} WIB` +
      `${m.terakhir ? `, memakai angka Google pukul ${jam(m.terakhir)} WIB` : ""}.`,
  };
}

/** Pesan MIME (teks + HTML, ditambah lampiran bila ada) yang diterima Gmail API sebagai `raw` (base64url). */
export function susunMime(p: {
  dari: string;
  ke: string;
  subjek: string;
  html: string;
  teks: string;
  lampiran?: { nama: string; jenis: string; isi: Uint8Array };
}): string {
  const batas = `jk-${Math.random().toString(36).slice(2)}`;
  const b64 = (s: string | Uint8Array) =>
    (typeof s === "string" ? Buffer.from(s, "utf8") : Buffer.from(s)).toString("base64").replace(/.{76}/g, "$&\r\n");
  const subjek = `=?UTF-8?B?${Buffer.from(p.subjek, "utf8").toString("base64")}?=`;
  const nama = `=?UTF-8?B?${Buffer.from("Website Jati Kembang", "utf8").toString("base64")}?=`;
  const mime = [
    `From: ${nama} <${p.dari}>`,
    `To: ${p.ke}`,
    `Subject: ${subjek}`,
    "MIME-Version: 1.0",
    ...(p.lampiran ? [`Content-Type: multipart/mixed; boundary="${batas}-campur"`, "", `--${batas}-campur`] : []),
    `Content-Type: multipart/alternative; boundary="${batas}"`,
    "",
    `--${batas}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(p.teks),
    `--${batas}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(p.html),
    `--${batas}--`,
    ...(p.lampiran
      ? [
          "",
          `--${batas}-campur`,
          `Content-Type: ${p.lampiran.jenis}; name="${p.lampiran.nama}"`,
          `Content-Disposition: attachment; filename="${p.lampiran.nama}"`,
          "Content-Transfer-Encoding: base64",
          "",
          b64(p.lampiran.isi),
          `--${batas}-campur--`,
        ]
      : []),
    "",
  ].join("\r\n");
  return Buffer.from(mime, "utf8").toString("base64url");
}
