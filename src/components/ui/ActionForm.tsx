"use client";

import { createContext, useActionState, useContext, useEffect, useLayoutEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { FormState } from "@/lib/form";
import { notif, useAdaNotifikasi } from "./Notifikasi";
import { Icon } from "./Icon";

const PendingContext = createContext(false);
const StateContext = createContext<FormState>(null);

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
      onInput={(e) => (e.target as HTMLElement).removeAttribute?.("aria-invalid")}
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const fd = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(fd));
      }}
    >
      {state?.error && !galatDiKolom && (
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
        <PendingContext.Provider value={pending}>{children}</PendingContext.Provider>
      </StateContext.Provider>
    </form>
  );
}

export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText = "Memproses…",
  name,
  value,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Hasil terakhir server action dari <ActionForm> terdekat (untuk komponen yang perlu bereaksi). */
export function useHasilForm(): FormState {
  return useContext(StateContext);
}

/** true selama form sedang dikirim. */
export function useFormTerkirim(): boolean {
  return useContext(PendingContext);
}

/** Pesan galat tepat di bawah kolom `name`, tampil bila server action mengembalikan { field: name }. */
export function FieldError({ name }: { name: string }) {
  const state = useContext(StateContext);
  if (!state?.error || state.field !== name) return null;
  return (
    <p data-galat-untuk={name} role="alert" className="mt-1 flex items-start gap-1 text-xs font-medium text-red-700">
      <Icon name="peringatan" className="mt-px h-3.5 w-3.5 shrink-0" /> {state.error}
    </p>
  );
}
