import type { Metadata } from "next";
import { logoutAdmin, logoutSuperadmin } from "@/actions/auth";
import { simpanProfilStaf, ubahPasswordStaf } from "@/actions/admin";
import { requireStaff } from "@/lib/auth";
import { AkunStaf } from "./AkunStaf";

export const metadata: Metadata = { title: "Akun saya" };

// [TAMBAHAN] Akun saya untuk staf: Admin (karyawan) dan Superadmin (owner) mengubah nama & password sendiri.
export default async function AkunStafPage() {
  const staf = await requireStaff();
  const owner = staf.role === "superadmin";
  return (
    <div>
      <h1 className="h-page">Akun saya</h1>
      <p className="mt-1 text-sm text-stone-500">
        Masuk sebagai {owner ? "Superadmin (owner)" : "Admin (karyawan)"}. Ubah nama yang tampil di panel dan password login Anda.
      </p>
      <div className="mt-6">
        <AkunStaf
          nama={staf.nama}
          email={staf.email}
          owner={owner}
          simpanProfil={simpanProfilStaf}
          ubahPassword={ubahPasswordStaf}
          keluar={owner ? logoutSuperadmin : logoutAdmin}
        />
      </div>
    </div>
  );
}
