import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { StaffLogin } from "@/components/StaffLogin";
import { Notice } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Login staf (admin & superadmin)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ keluar?: string; peran?: string }> };

// Wireframe A01 + S01 digabung: satu halaman login untuk aktor Admin dan Superadmin, dengan pilihan peran.
export default async function LoginStafPage({ searchParams }: Props) {
  if (await getSession("superadmin")) redirect("/superadmin");
  if (await getSession("admin")) redirect("/admin");
  const { keluar, peran } = await searchParams;
  return (
    <StaffLogin
      peranAwal={peran === "superadmin" ? "superadmin" : "admin"}
      pesan={keluar ? <Notice tone="sukses">Anda sudah keluar dari panel.</Notice> : undefined}
    />
  );
}
