"use client";

import { useState } from "react";
import { FieldError } from "@/components/ui/ActionForm";
import { PasswordInput } from "@/components/ui/PasswordInput";

/** Password baru + konfirmasi dengan indikator kekuatan dan kecocokan. */
export function PasswordBaru({
  labelPassword = "Password",
  labelKonfirmasi = "Konfirmasi password",
  wajib = true,
  bantuan,
}: {
  labelPassword?: string;
  labelKonfirmasi?: string;
  /** false = boleh dikosongkan (mis. saat mengubah akun tanpa mengganti password). */
  wajib?: boolean;
  bantuan?: string;
}) {
  const [pw, setPw] = useState("");
  return (
    <>
      <div>
        <label htmlFor="password" className="label">{labelPassword}{wajib ? " *" : ""}</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} meter onValue={setPw} wajib={wajib} />
        <FieldError name="password" />
        {bantuan && <p className="hint">{bantuan}</p>}
      </div>
      <div>
        <label htmlFor="konfirmasi" className="label">{labelKonfirmasi}{wajib ? " *" : ""}</label>
        <PasswordInput id="konfirmasi" name="konfirmasi" autoComplete="new-password" cocokDengan={pw} wajib={wajib || pw.length > 0} />
        <FieldError name="konfirmasi" />
      </div>
    </>
  );
}
