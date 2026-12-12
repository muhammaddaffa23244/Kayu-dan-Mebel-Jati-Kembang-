"use client";

import { useState } from "react";
import { FieldError } from "@/components/ui/ActionForm";
import { PasswordInput } from "@/components/ui/PasswordInput";

/** Password baru + konfirmasi dengan indikator kekuatan dan kecocokan. */
export function PasswordBaru({ labelPassword = "Password", labelKonfirmasi = "Konfirmasi password" }: { labelPassword?: string; labelKonfirmasi?: string }) {
  const [pw, setPw] = useState("");
  return (
    <>
      <div>
        <label htmlFor="password" className="label">{labelPassword} *</label>
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} meter onValue={setPw} />
        <FieldError name="password" />
      </div>
      <div>
        <label htmlFor="konfirmasi" className="label">{labelKonfirmasi} *</label>
        <PasswordInput id="konfirmasi" name="konfirmasi" autoComplete="new-password" cocokDengan={pw} />
        <FieldError name="konfirmasi" />
      </div>
    </>
  );
}
