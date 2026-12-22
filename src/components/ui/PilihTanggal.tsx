"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ToggleEvent } from "react";
import { Icon } from "./Icon";

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const HARI = [["Sen", "Senin"], ["Sel", "Selasa"], ["Rab", "Rabu"], ["Kam", "Kamis"], ["Jum", "Jumat"], ["Sab", "Sabtu"], ["Min", "Minggu"]];

// Semua hitungan memakai teks YYYY-MM-DD dan UTC supaya tidak bergeser sehari karena zona waktu.
const keTanggal = (iso: string) => new Date(`${iso}T00:00:00Z`);
const keIso = (d: Date) => d.toISOString().slice(0, 10);
const geserHari = (iso: string, n: number) => {
  const d = keTanggal(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return keIso(d);
};
/** Geser bulan; tanggal 31 yang tidak ada di bulan tujuan menjadi hari terakhir bulan itu. */
const geserBulan = (iso: string, n: number) => {
  const d = keTanggal(iso);
  const akhir = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0));
  return keIso(new Date(Date.UTC(akhir.getUTCFullYear(), akhir.getUTCMonth(), Math.min(d.getUTCDate(), akhir.getUTCDate()))));
};
/** 0 = Senin … 6 = Minggu */
const hariKe = (iso: string) => (keTanggal(iso).getUTCDay() + 6) % 7;
const hariIniWib = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

/**
 * Kolom tanggal panel: tetap <input type="date"> biasa (bisa diketik, ikut validasi dan pengiriman form),
 * tetapi kalendernya berbahasa Indonesia dan bergaya website. Di HP/tablet dan browser lama dipakai
 * kalender bawaan perangkat (diatur di globals.css, .pilih-tanggal).
 */
export function PilihTanggal({ id, name, defaultValue, required }: { id: string; name: string; defaultValue?: string; required?: boolean }) {
  const kolom = useRef<HTMLInputElement>(null);
  const kotak = useRef<HTMLDivElement>(null);
  const pindahFokus = useRef(false);
  const [buka, setBuka] = useState(false);
  const [terpilih, setTerpilih] = useState("");
  const [fokus, setFokus] = useState("2026-01-01");
  const [hariIni, setHariIni] = useState("");

  const posisikan = () => {
    const r = kolom.current?.getBoundingClientRect();
    if (!r || !kotak.current) return;
    const { offsetWidth: lebar, offsetHeight: tinggi } = kotak.current;
    const layar = window.innerHeight;
    const lebarLayar = document.documentElement.clientWidth;
    // Di bawah kolom; kalau tidak muat, di atasnya; kalau dua-duanya sempit (laptop pendek), di samping kolom supaya
    // kolom dan tombolnya tidak tertutup.
    let atas = r.bottom + 6;
    let kiri = Math.min(r.left, lebarLayar - lebar - 8);
    if (atas + tinggi > layar - 8) {
      atas = r.top - 6 - tinggi;
      if (atas < 8) {
        atas = Math.max(8, layar - tinggi - 8);
        kiri = r.right + 6 + lebar <= lebarLayar - 8 ? r.right + 6 : r.left - 6 - lebar;
      }
    }
    kotak.current.style.left = `${Math.max(8, kiri)}px`;
    kotak.current.style.top = `${atas}px`;
  };

  useEffect(() => {
    if (!buka) return;
    window.addEventListener("scroll", posisikan, { capture: true, passive: true });
    window.addEventListener("resize", posisikan);
    return () => {
      window.removeEventListener("scroll", posisikan, { capture: true });
      window.removeEventListener("resize", posisikan);
    };
  }, [buka]);

  // Fokus mengikuti tanggal hanya saat digeser dengan papan ketik, bukan saat menekan tombol bulan.
  useEffect(() => {
    if (!buka || !pindahFokus.current) return;
    pindahFokus.current = false;
    kotak.current?.querySelector<HTMLButtonElement>(`[data-tgl="${fokus}"]`)?.focus({ preventScroll: true });
  }, [buka, fokus]);

  // Isi kalender disiapkan sebelum tampil (beforetoggle tidak pernah digabung walau tombol diklik cepat) …
  const sebelumToggle = (e: ToggleEvent<HTMLDivElement>) => {
    if (e.newState !== "open") return setBuka(false);
    const ini = hariIniWib();
    const nilai = kolom.current?.value ?? "";
    setHariIni(ini);
    setTerpilih(nilai);
    setFokus(nilai || ini);
    setBuka(true);
  };
  // … lalu setelah tampil diletakkan di dekat kolomnya dan fokus masuk ke tanggal terpilih.
  const setelahToggle = (e: ToggleEvent<HTMLDivElement>) => {
    if (e.newState !== "open") return;
    posisikan();
    kotak.current?.querySelector<HTMLButtonElement>('[data-tgl][tabindex="0"]')?.focus({ preventScroll: true });
  };

  const isi = (iso: string) => {
    const el = kolom.current;
    if (!el) return;
    el.value = iso;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    kotak.current?.hidePopover();
  };

  const tombolPapan = (e: KeyboardEvent) => {
    const tujuan: Record<string, () => string> = {
      ArrowLeft: () => geserHari(fokus, -1),
      ArrowRight: () => geserHari(fokus, 1),
      ArrowUp: () => geserHari(fokus, -7),
      ArrowDown: () => geserHari(fokus, 7),
      Home: () => geserHari(fokus, -hariKe(fokus)),
      End: () => geserHari(fokus, 6 - hariKe(fokus)),
      PageUp: () => geserBulan(fokus, e.shiftKey ? -12 : -1),
      PageDown: () => geserBulan(fokus, e.shiftKey ? 12 : 1),
    };
    if (!tujuan[e.key]) return;
    e.preventDefault();
    pindahFokus.current = true;
    setFokus(tujuan[e.key]());
  };

  const awalBulan = `${fokus.slice(0, 8)}01`;
  const mulai = geserHari(awalBulan, -hariKe(awalBulan));
  const minggu = Array.from({ length: 6 }, (_, m) => Array.from({ length: 7 }, (_, h) => geserHari(mulai, m * 7 + h)));
  const judul = `${BULAN[Number(fokus.slice(5, 7)) - 1]} ${fokus.slice(0, 4)}`;

  const geser = (n: number, label: string, ganda = false) => (
    <button type="button" className="kalender-geser" aria-label={label} title={label} onClick={() => setFokus(geserBulan(fokus, n))}>
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {n < 0 ? <path d={ganda ? "M12 6l-6 6 6 6M19 6l-6 6 6 6" : "M15 6l-6 6 6 6"} /> : <path d={ganda ? "M12 6l6 6-6 6M5 6l6 6-6 6" : "M9 6l6 6-6 6"} />}
      </svg>
    </button>
  );

  return (
    <div className="pilih-tanggal">
      <input ref={kolom} id={id} name={name} type="date" defaultValue={defaultValue} required={required} className="input" />
      <button type="button" className="pilih-tanggal-tombol" popoverTarget={`${id}-kalender`} aria-label="Buka kalender">
        <Icon name="kalender" className="h-[18px] w-[18px]" aria-hidden />
      </button>
      <div ref={kotak} id={`${id}-kalender`} popover="auto" role="dialog" aria-label="Pilih tanggal" className="kalender" onBeforeToggle={sebelumToggle} onToggle={setelahToggle}>
        {buka && (
          <>
            <div className="flex items-center gap-0.5">
              {geser(-12, "Tahun sebelumnya", true)}
              {geser(-1, "Bulan sebelumnya")}
              <p className="flex-1 text-center text-sm font-semibold text-kayu-950" aria-live="polite">{judul}</p>
              {geser(1, "Bulan berikutnya")}
              {geser(12, "Tahun berikutnya", true)}
            </div>
            <table className="mt-2 w-full table-fixed border-separate border-spacing-0.5" onKeyDown={tombolPapan}>
              <thead>
                <tr>
                  {HARI.map(([pendek, panjang]) => (
                    <th key={pendek} scope="col" abbr={panjang} className="h-7 text-center text-xs font-medium text-stone-500">{pendek}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {minggu.map((baris) => (
                  <tr key={baris[0]}>
                    {baris.map((iso) => (
                      <td key={iso} className="p-0 text-center">
                        <button
                          type="button"
                          data-tgl={iso}
                          data-luar={iso.slice(0, 7) !== fokus.slice(0, 7) || undefined}
                          tabIndex={iso === fokus ? 0 : -1}
                          aria-pressed={iso === terpilih}
                          aria-current={iso === hariIni ? "date" : undefined}
                          aria-label={`${Number(iso.slice(8))} ${BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`}
                          className="kalender-hari"
                          onClick={() => isi(iso)}
                        >
                          {Number(iso.slice(8))}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-2 flex items-center justify-between border-t border-kayu-100 pt-2">
              {required ? <span /> : <button type="button" className="kalender-aksi" onClick={() => isi("")}>Kosongkan</button>}
              <button type="button" className="kalender-aksi" onClick={() => isi(hariIni)}>Hari ini</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
