"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import type { HasilLangsung } from "@/lib/data-google";

/*
 * [TAMBAHAN] Kartu "Sedang berlangsung" di dashboard Admin dan Superadmin.
 * Membaca /api/panel/google-langsung saat dibuka, lalu setiap menit selama tab ini terlihat.
 * Semua pengunjung website dihitung, baik yang login maupun tidak. Yang tidak dihitung: perangkat yang pernah
 * dipakai login Admin/Owner, dan browser yang memblokir Google Analytics.
 * Catatan harian untuk pengujian SEO tetap satu baris per hari (kartu Catatan harian di bawahnya).
 */

const SELANG = 60_000;
const bil = (n: number) => n.toLocaleString("id-ID");
const tglPanjang = (t: string) =>
  new Date(`${t}T00:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });
const tglPendek = (t: string) => new Date(`${t}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

type Keadaan = { data: HasilLangsung | null; memuat: boolean; galatJaringan: boolean };

export function GoogleLangsung() {
  const [k, setK] = useState<Keadaan>({ data: null, memuat: true, galatJaringan: false });
  const sedang = useRef(false);

  const muat = useCallback(async () => {
    if (sedang.current) return;
    sedang.current = true;
    setK((s) => ({ ...s, memuat: true }));
    try {
      const res = await fetch("/api/panel/google-langsung", { cache: "no-store" });
      const data = (await res.json()) as HasilLangsung;
      setK({ data, memuat: false, galatJaringan: false });
    } catch {
      setK((s) => ({ ...s, memuat: false, galatJaringan: true }));
    } finally {
      sedang.current = false;
    }
  }, []);

  useEffect(() => {
    // Pembacaan pertama ditunda ke tick berikutnya agar setState tidak terjadi langsung di dalam effect.
    const awal = setTimeout(muat, 0);
    const jalan = setInterval(() => {
      if (document.visibilityState === "visible") muat();
    }, SELANG);
    const saatTerlihat = () => document.visibilityState === "visible" && muat();
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      clearTimeout(awal);
      clearInterval(jalan);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [muat]);

  const d = k.data;
  return (
    <section className="card overflow-hidden" aria-labelledby="judul-langsung">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-kayu-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="kpi-ikon"><Icon name="mata" className="h-[18px] w-[18px]" aria-hidden /></span>
          <div>
            <h2 id="judul-langsung" className="h-section flex items-center gap-2">
              Sedang berlangsung
              <span className="titik-langsung" aria-hidden />
            </h2>
            <p className="text-xs text-stone-500" aria-live="polite">
              {d?.status === "ok" ? `Diperbarui otomatis tiap menit. Terakhir ${jam(d.diambil)} WIB.` : "Diperbarui otomatis tiap menit."}
            </p>
          </div>
        </div>
        <button type="button" onClick={muat} disabled={k.memuat} className="btn-outline btn-sm">
          <Icon name="jam" className="h-3.5 w-3.5" aria-hidden /> {k.memuat ? "Memuat…" : "Muat ulang"}
        </button>
      </div>

      <div className="p-5">
        {!d && k.memuat && <Kerangka />}
        {k.galatJaringan && !d && <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200" role="status"><Icon name="peringatan" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>Gagal tersambung ke server. Periksa internet, lalu tekan Muat ulang.</span></p>}
        {d?.status === "belum_terhubung" && (
          <p className="text-sm text-stone-600">Akun Google belum dihubungkan. Owner menghubungkannya di menu Monitoring SEO.</p>
        )}
        {d?.status === "gagal" && <p className="flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200" role="status"><Icon name="peringatan" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><b>Analytics gagal dibaca.</b> {d.pesan}</span></p>}
        {d?.status === "ok" && <Isi d={d} />}
      </div>
    </section>
  );
}

function Isi({ d }: { d: Extract<HasilLangsung, { status: "ok" }> }) {
  const h = d.hariIni;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
        <div className="rounded-2xl bg-kayu-950 p-4 text-kayu-50">
          <p className="text-xs text-kayu-300">Pengunjung aktif, 30 menit terakhir</p>
          <p className="mt-1 font-display text-4xl font-semibold tabular-nums text-white">{bil(d.aktif30Menit)}</p>
          <p className="mt-2 text-xs text-kayu-300">
            {bil(d.event30Menit.page_view)} halaman dibuka, {bil(d.event30Menit.view_item)} produk dilihat, {bil(d.event30Menit.add_to_cart)} masuk keranjang,{" "}
            {bil(d.event30Menit.purchase)} pembelian.
          </p>
          {d.halamanAktif.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs">
              {d.halamanAktif.map((p) => (
                <li key={p.judul} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate text-kayu-100">{p.judul}</span>
                  <span className="shrink-0 tabular-nums text-kayu-300">{bil(p.dilihat)}×</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-sm font-semibold text-kayu-900">
            Hari ini, {tglPanjang(d.tanggalHariIni)} <span className="font-normal text-stone-500">(sementara, sejak 00.00 WIB)</span>
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Angka label="Pengguna" nilai={h.pengguna} />
            <Angka label="Kunjungan" nilai={h.sesi} />
            <Angka label="Dari Google" nilai={h.sesiOrganik} />
            <Angka label="Halaman dibuka" nilai={h.event.page_view} />
            <Angka label="Produk dilihat" nilai={h.event.view_item} />
            <Angka label="Masuk keranjang" nilai={h.event.add_to_cart} />
            <Angka label="Mulai checkout" nilai={h.event.begin_checkout} />
            <Angka label="Membeli" nilai={h.event.purchase} />
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-x-6 gap-y-2 border-t border-kayu-100 pt-4 text-sm">
        <p className="font-semibold text-kayu-900">Search Console</p>
        {d.gscGagal ? (
          <p className="flex min-w-0 items-start gap-1.5 text-red-800"><Icon name="peringatan" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span>{d.gscGagal}</span></p>
        ) : d.gscTerbaru.length > 0 ? (
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-stone-700">
            {d.gscTerbaru.map((g) => (
              <li key={g.tanggal}>
                {tglPendek(g.tanggal)}: <b className="tabular-nums">{bil(g.tayangan)}</b> tayangan, <b className="tabular-nums">{bil(g.klik)}</b> klik
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-stone-700">Belum ada tayangan di Google dalam 5 hari terakhir.</p>
        )}
        <p className="w-full text-xs text-stone-500">
          Search Console tidak punya data realtime: angkanya baru muncul sekitar 1 sampai 3 hari kemudian, dan hari paling baru biasanya masih bertambah. Angka hari ini dari Analytics juga masih
          bisa bertambah beberapa menit setelah kunjungan. Angka resmi untuk pengujian SEO ada di Catatan harian.
        </p>
      </div>
    </div>
  );
}

function Angka({ label, nilai }: { label: string; nilai: number }) {
  return (
    <div className="rounded-xl bg-kayu-50 px-3 py-2.5 ring-1 ring-kayu-100">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tabular-nums text-kayu-950">{bil(nilai)}</dd>
    </div>
  );
}

function Kerangka() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]" aria-hidden>
      <div className="kerangka h-36 rounded-2xl" />
      <div className="kerangka h-36 rounded-2xl" />
    </div>
  );
}
