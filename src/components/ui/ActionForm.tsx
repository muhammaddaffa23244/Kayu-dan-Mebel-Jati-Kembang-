"use client";

import { createContext, useActionState, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/lib/form";
import { notif, useAdaNotifikasi } from "./Notifikasi";
import { Icon } from "./Icon";

const PendingContext = createContext(false);
const StateContext = createContext<FormState>(null);
/** Galat yang ditemukan di browser sebelum dikirim (validasi langsung), per nama kolom. */
const LokalContext = createContext<Record<string, string>>({});
/** Memeriksa sebagian kolom (mis. satu langkah formulir) dengan pesan yang sama seperti validasi langsung. */
const CekContext = createContext<(wadah: HTMLElement | null) => boolean>(() => true);

type Kolom = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function kolomDariTarget(t: EventTarget | null): Kolom | null {
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement ? t : null;
}

/** Kolom yang ikut divalidasi langsung: punya nama, terlihat, aktif, dan bukan tombol/hidden/radio. */
function bisaDicek(el: Kolom): boolean {
  if (!el.name || el.disabled) return false;
  if (el instanceof HTMLInputElement && ["hidden", "submit", "button", "reset", "radio", "image"].includes(el.type)) return false;
  if ("readOnly" in el && el.readOnly) return false;
  const v = el as HTMLElement & { checkVisibility?: () => boolean };
  return v.checkVisibility ? v.checkVisibility() : el.offsetParent !== null;
}

function labelKolom(el: Kolom): string {
  const lbl = el.id ? el.form?.querySelector(`label[for="${CSS.escape(el.id)}"]`) : el.closest("label");
  const teks = (lbl?.textContent ?? "").replace(/\*/g, "").replace(/\(.*?\)/g, "").replace(/\s+/g, " ").trim();
  return teks || "Kolom ini";
}

const digit = (v: string) => v.replace(/\D/g, "");

/** Pesan galat dalam bahasa sehari-hari, atau null bila isian sudah benar. */
function pesanKolom(el: Kolom): string | null {
  const nilai = el.value.trim();
  const label = labelKolom(el);
  const v = el.validity;
  if (el instanceof HTMLInputElement && el.type === "checkbox") return v.valueMissing ? `Centang "${label}" dulu untuk melanjutkan.` : null;
  if (v.valueMissing || (el.required && !nilai)) return el instanceof HTMLSelectElement ? `Pilih ${label.toLowerCase()} dulu.` : `${label} wajib diisi.`;
  if (!nilai) return null;
  if (el instanceof HTMLInputElement) {
    if (el.type === "email" && (v.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(nilai))) return "Format email belum benar. Contoh: nama@gmail.com";
    if (el.type === "tel") {
      const n = digit(nilai).length;
      if (n < 8) return `Nomor HP terlalu pendek (${n} digit). Minimal 8 digit, contoh 0812 3456 7890.`;
      if (n > 15) return `Nomor HP terlalu panjang (${n} digit). Maksimal 15 digit.`;
    }
    if (el.dataset.format === "rupiah" && Number(digit(nilai)) <= 0) return "Isi harga dengan angka lebih dari 0, contoh 1.500.000.";
  }
  if (v.tooShort) return `${label} minimal ${(el as HTMLInputElement).minLength} karakter (sekarang ${nilai.length}).`;
  if (v.rangeUnderflow) return `${label} minimal ${(el as HTMLInputElement).min}.`;
  if (v.rangeOverflow) return `${label} maksimal ${(el as HTMLInputElement).max}.`;
  if (v.patternMismatch) return el.title || `Format ${label.toLowerCase()} belum sesuai.`;
  return null;
}

/** 081234567890 → 0812 3456 7890 (tanda + di depan tetap). */
function rapikanHp(v: string): string {
  const plus = v.trimStart().startsWith("+") ? "+" : "";
  return plus + (digit(v).slice(0, 15).match(/.{1,4}/g) ?? []).join(" ");
}

/** 1500000 → 1.500.000 */
function rapikanRupiah(v: string): string {
  const d = digit(v).replace(/^0+(?=\d)/, "").slice(0, 13);
  return d.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Format otomatis saat mengetik, kursor tetap di posisi angka yang sama. */
function formatSaatKetik(el: HTMLInputElement) {
  const format = el.type === "tel" ? rapikanHp : el.dataset.format === "rupiah" ? rapikanRupiah : null;
  if (!format) return;
  const posisi = el.selectionStart ?? el.value.length;
  const angkaSebelum = digit(el.value.slice(0, posisi)).length;
  const baru = format(el.value);
  if (baru === el.value) return;
  el.value = baru;
  let i = 0;
  let n = 0;
  while (i < baru.length && n < angkaSebelum) if (/\d/.test(baru[i++])) n++;
  try {
    el.setSelectionRange(i, i);
  } catch {
    // tipe input tertentu tidak mendukung posisi kursor
  }
}

/**
 * Form yang memanggil server action dan menampilkan pesan validasi.
 * Isian tidak dikosongkan saat terjadi galat, sehingga pengguna cukup
 * memperbaiki field yang salah (Activity Diagram: "data tidak valid →
 * kembali ke form").
 */
export function ActionForm({
  action,
  children,
  className,
  encType,
  resetOnSuccess = false,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  encType?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const alertRef = useRef<HTMLParagraphElement>(null);
  // true bila galat sudah tampil di bawah kolomnya (<FieldError>), sehingga kotak galat di atas form tidak perlu.
  const [galatDiKolom, setGalatDiKolom] = useState(false);
  // Di halaman pelanggan setiap hasil juga tampil sebagai notifikasi (hijau/kuning/merah).
  const adaNotifikasi = useAdaNotifikasi();
  // Validasi langsung di browser: galat per kolom dan ringkasan di atas form bila kolomnya tidak punya tempat pesan.
  const [lokal, setLokal] = useState<Record<string, string>>({});
  const [galatAtas, setGalatAtas] = useState<string | null>(null);

  const tandai = (el: Kolom, pesan: string | null) => {
    if (pesan) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
    setLokal((l) => {
      if ((l[el.name] ?? null) === pesan) return l;
      const baru = { ...l };
      if (pesan) baru[el.name] = pesan;
      else delete baru[el.name];
      return baru;
    });
  };

  // Periksa kolom di dalam `wadah`; kolom salah pertama mendapat fokus. true bila semuanya benar.
  const cekWadah = (wadah: HTMLElement | null): boolean => {
    if (!wadah) return true;
    let pertama: Kolom | null = null;
    for (const item of Array.from(wadah.querySelectorAll("input, textarea, select"))) {
      const el = kolomDariTarget(item);
      if (!el || !bisaDicek(el)) continue;
      const pesan = pesanKolom(el);
      tandai(el, pesan);
      if (pesan && !pertama) pertama = el;
    }
    if (pertama) {
      pertama.scrollIntoView({ block: "center", behavior: "smooth" });
      pertama.focus({ preventScroll: true });
      return false;
    }
    return true;
  };

  useEffect(() => {
    if (!adaNotifikasi || !state) return;
    if (state.ok) notif({ nada: state.nada ?? "sukses", judul: state.judul ?? "Berhasil", pesan: state.ok });
    else if (state.error) notif({ nada: state.nada ?? "peringatan", judul: state.judul ?? "Periksa kembali", pesan: state.error });
  }, [state, adaNotifikasi]);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  // Galat validasi: tandai kolom yang salah, arahkan layar dan kursor ke kolom itu
  // (Activity Diagram 1: "data tidak valid dikembalikan untuk diperbaiki").
  useLayoutEffect(() => {
    const form = formRef.current;
    if (!form || !state?.error) {
      setGalatDiKolom(false);
      return;
    }
    const field = state.field;
    setGalatDiKolom(Boolean(field && form.querySelector(`[data-galat-untuk="${CSS.escape(field)}"]`)));
    form.querySelectorAll("[aria-invalid='true']").forEach((el) => el.removeAttribute("aria-invalid"));
    const item = field ? form.elements.namedItem(field) : null;
    const pertama = item instanceof RadioNodeList ? (item[0] as HTMLElement | undefined) : (item as HTMLElement | null);
    const el = pertama instanceof HTMLInputElement && pertama.type === "hidden" ? null : pertama;
    if (el) {
      if (!(item instanceof RadioNodeList)) el.setAttribute("aria-invalid", "true");
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      el.focus({ preventScroll: true });
    } else {
      alertRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      className={className}
      // POST: bila tombol ditekan sebelum JavaScript halaman selesai dimuat (internet lambat), isian
      // (termasuk password) tidak ikut tertulis di alamat URL / riwayat browser seperti pada GET bawaan.
      method="post"
      encType={encType}
      noValidate
      onInput={(e) => {
        const el = kolomDariTarget(e.target);
        if (!el) return;
        if (el instanceof HTMLInputElement) formatSaatKetik(el);
        el.dataset.disentuh = "1";
        // Kolom yang sudah ditandai salah dicek ulang setiap ketikan, jadi tanda merah hilang begitu isiannya benar.
        if (lokal[el.name] !== undefined || el.getAttribute("aria-invalid") === "true") tandai(el, pesanKolom(el));
        if (galatAtas) setGalatAtas(null);
      }}
      onBlur={(e) => {
        const el = kolomDariTarget(e.target);
        if (!el || !bisaDicek(el)) return;
        if (el.value !== "" || el.dataset.disentuh) tandai(el, pesanKolom(el));
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        // Periksa semua kolom sebelum dikirim, supaya kesalahan terlihat sebelum tombol ditekan berulang kali.
        const salah: { el: Kolom; pesan: string }[] = [];
        for (const item of Array.from(form.elements)) {
          const el = kolomDariTarget(item);
          if (!el || !bisaDicek(el)) continue;
          const pesan = pesanKolom(el);
          if (pesan) salah.push({ el, pesan });
        }
        if (salah.length > 0) {
          const semua: Record<string, string> = {};
          for (const { el, pesan } of salah) {
            el.setAttribute("aria-invalid", "true");
            semua[el.name] ??= pesan;
          }
          setLokal(semua);
          const { el, pesan } = salah[0];
          const adaTempat = form.querySelector(`[data-slot-galat="${CSS.escape(el.name)}"]`);
          setGalatAtas(adaTempat ? null : `${labelKolom(el)}: ${pesan}`);
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.focus({ preventScroll: true });
          return;
        }
        setLokal({});
        setGalatAtas(null);
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(form, submitter);
        // Isian yang dirapikan untuk dibaca (spasi nomor HP, titik ribuan harga) dikirim sebagai angka bersih.
        for (const item of Array.from(form.elements)) {
          if (!(item instanceof HTMLInputElement) || !item.name || item.disabled) continue;
          if (item.type === "tel") fd.set(item.name, item.value.trim().replace(/[\s-]/g, ""));
          else if (item.dataset.format === "rupiah") fd.set(item.name, digit(item.value));
        }
        startTransition(() => formAction(fd));
      }}
    >
      {galatAtas && (
        <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {galatAtas}
        </p>
      )}
      {state?.error && !galatDiKolom && !galatAtas && (
        <p ref={alertRef} role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}
      {state?.ok && !adaNotifikasi && (
        <p role="status" className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
          {state.ok}
        </p>
      )}
      <StateContext.Provider value={state}>
        <LokalContext.Provider value={lokal}>
          <CekContext.Provider value={cekWadah}>
            <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
          </CekContext.Provider>
        </LokalContext.Provider>
      </StateContext.Provider>
    </form>
  );
}

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "Memproses…",
  doneText = "Berhasil",
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  /** Teks singkat dengan centang hijau sesaat setelah berhasil disimpan. */
  doneText?: string;
  name?: string;
  value?: string;
}) {
  const pending = useContext(PendingContext);
  const state = useContext(StateContext);
  const diklik = useRef(false);
  const [berhasil, setBerhasil] = useState(false);

  // Centang hijau hanya pada tombol yang ditekan, setelah hasilnya sukses.
  useEffect(() => {
    if (!diklik.current) return;
    if (!state?.ok) {
      diklik.current = false;
      return;
    }
    const mulai = setTimeout(() => {
      diklik.current = false;
      setBerhasil(true);
    }, 0);
    const selesai = setTimeout(() => setBerhasil(false), 2200);
    return () => {
      clearTimeout(mulai);
      clearTimeout(selesai);
      // Hasil baru datang sebelum 2,2 detik: centang dilepas supaya tombol tidak terkunci.
      setBerhasil(false);
    };
  }, [state]);

  return (
    <button
      type="submit"
      className={`${className}${berhasil ? " tombol-berhasil" : ""}`}
      disabled={pending || berhasil}
      aria-busy={pending || undefined}
      name={name}
      value={value}
      onClick={() => {
        diklik.current = true;
      }}
    >
      {pending ? (
        <>
          <span className="putar-muat" aria-hidden /> {pendingText}
        </>
      ) : berhasil ? (
        <>
          <Icon name="centang" className="h-4 w-4" /> {doneText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

/** Hasil terakhir server action dari <ActionForm> terdekat (untuk komponen yang perlu bereaksi). */
export function useHasilForm(): FormState {
  return useContext(StateContext);
}

/** Fungsi pemeriksa kolom untuk formulir bertahap (tombol "Lanjut" sebelum tombol kirim). */
export function useCekKolom(): (wadah: HTMLElement | null) => boolean {
  return useContext(CekContext);
}

/** true selama form sedang dikirim. */
export function useFormTerkirim(): boolean {
  return useContext(PendingContext);
}

/** Pesan galat tepat di bawah kolom `name`, tampil bila server action mengembalikan { field: name }. */
export function FieldError({ name }: { name: string }) {
  const state = useContext(StateContext);
  const lokal = useContext(LokalContext);
  const pesan = state?.error && state.field === name ? state.error : lokal[name];
  if (!pesan) return <span data-slot-galat={name} hidden />;
  return (
    <p data-slot-galat={name} data-galat-untuk={name} role="alert" className="mt-1 flex items-start gap-1 text-xs font-medium text-red-700">
      <Icon name="peringatan" className="mt-px h-3.5 w-3.5 shrink-0" /> {pesan}
    </p>
  );
}
