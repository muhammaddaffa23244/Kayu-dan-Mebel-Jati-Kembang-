"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { STAF_IDLE_MENIT } from "@/lib/sesi-token-batas";

const BATAS = STAF_IDLE_MENIT * 60_000;
const PERINGATAN = 5 * 60_000;

/*
 * Pengingat sesi di panel Admin & Superadmin. Server memutus sesi setelah 2 jam tanpa aktivitas;
 * komponen ini memberi tahu 5 menit sebelumnya (agar isian formulir tidak hilang) dan, setelah
 * batas lewat, membawa staf ke halaman login dengan penjelasan. Aktivitas = berpindah halaman
 * atau mengirim formulir, sama dengan yang dihitung server.
 */
export function PengingatSesi({ peran }: { peran: "admin" | "superadmin" }) {
  const router = useRouter();
  const terakhir = useRef(0);
  const jalur = useRef("");
  const [sisa, setSisa] = useState<number | null>(null);
  const [memperpanjang, setMemperpanjang] = useState(false);

  useEffect(() => {
    terakhir.current = Date.now();
    jalur.current = location.pathname + location.search;
    let memeriksa = false;
    const keLogin = () => router.replace(`/staf/login?peran=${peran}&sesi=habis`);

    const aktivitas = () => {
      terakhir.current = Date.now();
      setSisa(null);
    };

    const cek = async () => {
      const sekarang = location.pathname + location.search;
      if (sekarang !== jalur.current) {
        jalur.current = sekarang;
        aktivitas();
        return;
      }
      const diam = Date.now() - terakhir.current;
      if (diam < BATAS) {
        setSisa(diam >= BATAS - PERINGATAN ? BATAS - diam : null);
        return;
      }
      if (memeriksa) return;
      memeriksa = true;
      // Header x-cek-sesi: pengecekan ini tidak dihitung sebagai aktivitas.
      const hasil = await fetch("/staf/sesi", { headers: { "x-cek-sesi": "1" }, cache: "no-store" })
        .then((r) => r.json() as Promise<{ aktif: boolean }>)
        .catch(() => null);
      memeriksa = false;
      if (hasil && !hasil.aktif) keLogin();
      else aktivitas();
    };

    const saatTerlihat = () => {
      if (document.visibilityState === "visible") void cek();
    };
    const id = window.setInterval(() => void cek(), 15_000);
    document.addEventListener("submit", aktivitas, true);
    document.addEventListener("visibilitychange", saatTerlihat);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("submit", aktivitas, true);
      document.removeEventListener("visibilitychange", saatTerlihat);
    };
  }, [peran, router]);

  async function tetapMasuk() {
    setMemperpanjang(true);
    const hasil = await fetch("/staf/sesi", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ aktif: boolean }>)
      .catch(() => null);
    setMemperpanjang(false);
    if (hasil && !hasil.aktif) {
      router.replace(`/staf/login?peran=${peran}&sesi=habis`);
      return;
    }
    terakhir.current = Date.now();
    setSisa(null);
  }

  if (sisa === null) return null;
  const menit = Math.ceil(sisa / 60_000);
  return (
    <div
      role="alertdialog"
      aria-labelledby="judul-sesi"
      aria-describedby="ket-sesi"
      className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-md rounded-2xl border border-madu-300 bg-white p-5 shadow-serat sm:left-auto sm:right-6 sm:mx-0"
    >
      <div className="flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-madu-100 text-kayu-900" aria-hidden>
          <Icon name="jam" className="h-5 w-5" />
        </span>
        <div>
          <p id="judul-sesi" className="font-semibold text-kayu-950">
            Sesi berakhir {menit <= 1 ? "kurang dari 1 menit lagi" : `dalam ${menit} menit`}
          </p>
          <p id="ket-sesi" className="mt-1 text-sm text-stone-600">
            Demi keamanan, panel keluar otomatis setelah {STAF_IDLE_MENIT / 60} jam tanpa aktivitas. Simpan pekerjaan Anda atau tetap masuk.
          </p>
          <button type="button" onClick={tetapMasuk} disabled={memperpanjang} className="btn-dark btn-sm mt-4">
            {memperpanjang ? "Memperpanjang…" : "Tetap masuk"}
          </button>
        </div>
      </div>
    </div>
  );
}
