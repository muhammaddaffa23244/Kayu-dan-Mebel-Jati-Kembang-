import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { LaporanPdf } from "./rekap-inti";

/*
 * [TAMBAHAN] PDF rekap harian penelitian SEO (A4, satu hari per file).
 * Isinya disusun isiPdfRekap() di rekap-inti.ts (angka yang sama dengan email); file ini hanya menggambar.
 * Dipakai rekap 23.55 WIB yang disimpan ke Google Drive dan tombol "Unduh PDF" di panel.
 */

const A4 = { lebar: 595.28, tinggi: 841.89 };
const TEPI = 40;
const LEBAR = A4.lebar - TEPI * 2;
const W = {
  tua: rgb(0.169, 0.114, 0.071),
  madu: rgb(0.784, 0.537, 0.169),
  krem: rgb(0.984, 0.969, 0.945),
  garis: rgb(0.918, 0.859, 0.784),
  abu: rgb(0.42, 0.373, 0.333),
  putih: rgb(1, 1, 1),
  kuning: rgb(1, 0.957, 0.898),
  kuningTepi: rgb(0.941, 0.788, 0.541),
};
type Warna = ReturnType<typeof rgb>;

/** Huruf standar PDF hanya mengenal Latin-1 (WinAnsi): ganti tanda yang tidak dikenal. */
export const aman = (s: string) =>
  s
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "");

function potong(teks: string, font: PDFFont, ukuran: number, maks: number): string[] {
  const baris: string[] = [];
  let kini = "";
  for (const kata of aman(teks).split(/\s+/).filter(Boolean)) {
    const coba = kini ? `${kini} ${kata}` : kata;
    if (!kini || font.widthOfTextAtSize(coba, ukuran) <= maks) kini = coba;
    else {
      baris.push(kini);
      kini = kata;
    }
  }
  if (kini) baris.push(kini);
  return baris;
}

export async function buatPdfRekap(l: LaporanPdf): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(aman(`Rekap SEO Jati Kembang ${l.tanggal}`));
  doc.setAuthor("Website Jati Kembang");
  doc.setSubject(aman(`Rekap harian penelitian SEO, ${l.judul}`));
  doc.setCreator("Website Jati Kembang");
  doc.setProducer("Website Jati Kembang");
  doc.setLanguage("id-ID");
  const biasa = await doc.embedFont(StandardFonts.Helvetica);
  const tebal = await doc.embedFont(StandardFonts.HelveticaBold);

  let hal: PDFPage = doc.addPage([A4.lebar, A4.tinggi]);
  let y = A4.tinggi - TEPI;
  const halBaru = () => {
    hal = doc.addPage([A4.lebar, A4.tinggi]);
    y = A4.tinggi - TEPI;
  };
  const butuh = (tinggi: number) => {
    if (y - tinggi < TEPI + 24) halBaru();
  };
  const tulis = (teks: string, x: number, yy: number, o: { ukuran?: number; tebal?: boolean; warna?: Warna; kanan?: number } = {}) => {
    const font = o.tebal ? tebal : biasa;
    const ukuran = o.ukuran ?? 10;
    const t = aman(teks);
    const xx = o.kanan !== undefined ? o.kanan - font.widthOfTextAtSize(t, ukuran) : x;
    hal.drawText(t, { x: xx, y: yy, size: ukuran, font, color: o.warna ?? W.tua });
  };
  const paragraf = (teks: string, o: { ukuran?: number; warna?: Warna } = {}) => {
    const ukuran = o.ukuran ?? 10;
    for (const b of potong(teks, biasa, ukuran, LEBAR)) {
      butuh(ukuran + 4);
      tulis(b, TEPI, y - ukuran, { ukuran, warna: o.warna });
      y -= ukuran + 4;
    }
  };
  /** Judul bagian; `ruang` = tinggi isi di bawahnya agar judul tidak tertinggal sendirian di bawah halaman. */
  const subjudul = (teks: string, ruang = 36) => {
    butuh(Math.min(34 + ruang, A4.tinggi - TEPI * 2 - 40));
    y -= 14;
    tulis(teks, TEPI, y - 12, { ukuran: 12, tebal: true });
    y -= 20;
  };

  // ---------------- Kepala
  const tinggiKepala = 78;
  hal.drawRectangle({ x: 0, y: A4.tinggi - tinggiKepala, width: A4.lebar, height: tinggiKepala, color: W.tua });
  tulis("JATI KEMBANG \u00b7 REKAP HARIAN SEO", TEPI, A4.tinggi - 28, { ukuran: 9, tebal: true, warna: W.madu });
  tulis("www.jatikembang.my.id", 0, A4.tinggi - 28, { ukuran: 9, warna: W.garis, kanan: A4.lebar - TEPI });
  tulis(l.judul, TEPI, A4.tinggi - 52, { ukuran: 20, tebal: true, warna: W.putih });
  tulis(l.keterangan, TEPI, A4.tinggi - 68, { ukuran: 10, warna: W.garis });
  y = A4.tinggi - tinggiKepala - 16;
  paragraf(l.status, { ukuran: 9, warna: W.abu });

  // ---------------- Kartu angka utama (3 kolom)
  if (l.kartu.length) {
    y -= 6;
    const jarak = 10;
    const lk = (LEBAR - jarak * 2) / 3;
    const tk = 58;
    l.kartu.forEach((c, i) => {
      if (i % 3 === 0) {
        if (i > 0) y -= tk + jarak;
        butuh(tk);
      }
      const x = TEPI + (i % 3) * (lk + jarak);
      hal.drawRectangle({ x, y: y - tk, width: lk, height: tk, color: W.putih, borderColor: W.garis, borderWidth: 1 });
      tulis(c.label, x + 10, y - 15, { ukuran: 9, warna: W.abu });
      tulis(c.nilai, x + 10, y - 37, { ukuran: 18, tebal: true });
      if (c.banding) tulis(`${c.banding} dari hari sebelumnya`, x + 10, y - 50, { ukuran: 8, warna: W.abu });
    });
    y -= tk + 8;
  }

  // ---------------- Alur belanja
  if (l.corong.length) {
    subjudul("Aktivitas pengunjung (event tracking Google Analytics 4)");
    const maks = Math.max(1, ...l.corong.map((c) => c.nilai));
    const xBatang = TEPI + 120;
    const lebarBatang = LEBAR - 120 - 40;
    for (const c of l.corong) {
      butuh(18);
      tulis(c.label, TEPI, y - 10, { ukuran: 10, warna: W.abu });
      hal.drawRectangle({ x: xBatang, y: y - 11, width: lebarBatang, height: 9, color: W.garis });
      hal.drawRectangle({ x: xBatang, y: y - 11, width: Math.max(2, (c.nilai / maks) * lebarBatang), height: 9, color: W.madu });
      tulis(String(c.nilai), 0, y - 10, { ukuran: 10, tebal: true, kanan: TEPI + LEBAR });
      y -= 18;
    }
    if (l.tahap) {
      y -= 2;
      paragraf(l.tahap, { ukuran: 9, warna: W.abu });
    }
  }

  // ---------------- Tabel (kolom pertama rata kiri, sisanya rata kanan)
  const tabel = (kolom: string[], baris: string[][], lebarKolom: number[], tebalKolom = -1) => {
    const tinggi = 18;
    const kepala = () => {
      hal.drawRectangle({ x: TEPI, y: y - tinggi, width: LEBAR, height: tinggi, color: W.krem });
      let x = TEPI;
      kolom.forEach((k, i) => {
        if (i === 0) tulis(k, x + 6, y - 12, { ukuran: 8, tebal: true, warna: W.abu });
        else tulis(k, 0, y - 12, { ukuran: 8, tebal: true, warna: W.abu, kanan: x + lebarKolom[i] - 6 });
        x += lebarKolom[i];
      });
      y -= tinggi;
    };
    butuh(tinggi * 2);
    kepala();
    for (const b of baris) {
      if (y - tinggi < TEPI + 24) {
        halBaru();
        kepala();
      }
      let x = TEPI;
      b.forEach((isi, i) => {
        if (i === 0) tulis(isi, x + 6, y - 12, { ukuran: 9 });
        else tulis(isi, 0, y - 12, { ukuran: 9, tebal: i === tebalKolom, kanan: x + lebarKolom[i] - 6 });
        x += lebarKolom[i];
      });
      hal.drawLine({ start: { x: TEPI, y: y - tinggi }, end: { x: TEPI + LEBAR, y: y - tinggi }, thickness: 0.5, color: W.garis });
      y -= tinggi;
    }
  };

  const tinggiTabel = (n: number) => (n + 1) * 18;
  if (l.adaData) {
    subjudul("Indikator pengujian SEO hari ini", tinggiTabel(l.semua.length));
    tabel(
      ["Angka", "Hari ini", "Hari sebelumnya", "Sumber"],
      l.semua.map((s) => [s.label, s.kini, s.lalu, s.sumber]),
      [LEBAR * 0.4, LEBAR * 0.17, LEBAR * 0.2, LEBAR * 0.23],
      1,
    );
  }

  if (l.catatan.length) {
    y -= 12;
    const isi = l.catatan.flatMap((c) => potong(`- ${c}`, biasa, 9, LEBAR - 24));
    const tinggi = 26 + isi.length * 13;
    butuh(tinggi);
    hal.drawRectangle({ x: TEPI, y: y - tinggi, width: LEBAR, height: tinggi, color: W.kuning, borderColor: W.kuningTepi, borderWidth: 1 });
    tulis("Perlu dicek", TEPI + 12, y - 16, { ukuran: 10, tebal: true });
    isi.forEach((b, i) => tulis(b, TEPI + 12, y - 30 - i * 13, { ukuran: 9 }));
    y -= tinggi;
  }

  subjudul("7 hari terakhir", tinggiTabel(l.tujuh.baris.length) + 16);
  if (l.tujuh.baris.length) {
    const sisa = (LEBAR - 110) / 6;
    tabel(l.tujuh.kolom, l.tujuh.baris, [110, sisa, sisa, sisa, sisa, sisa, sisa]);
    if (l.tujuh.keterangan) {
      y -= 4;
      paragraf(l.tujuh.keterangan, { ukuran: 8, warna: W.abu });
    }
  } else paragraf("Belum ada catatan.", { ukuran: 9, warna: W.abu });

  if (l.rata) {
    subjudul("Rata-rata per hari, sebelum vs setelah penerapan SEO On-Page", tinggiTabel(l.rata.baris.length));
    tabel(l.rata.kolom, l.rata.baris, [LEBAR * 0.4, LEBAR * 0.3, LEBAR * 0.3]);
  }

  // ---------------- Kaki dan nomor halaman di setiap halaman
  const halaman = doc.getPages();
  const kaki = potong(l.kaki, biasa, 7.5, LEBAR - 50);
  halaman.forEach((p, i) => {
    kaki.forEach((b, j) => p.drawText(b, { x: TEPI, y: 18 + (kaki.length - 1 - j) * 10, size: 7.5, font: biasa, color: W.abu }));
    const nomor = `${i + 1} / ${halaman.length}`;
    p.drawText(nomor, { x: TEPI + LEBAR - biasa.widthOfTextAtSize(nomor, 7.5), y: 18, size: 7.5, font: biasa, color: W.abu });
  });

  return doc.save();
}
