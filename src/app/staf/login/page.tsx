import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { StaffLogin } from "@/components/StaffLogin";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { SorotTombol } from "@/components/ui/SorotTombol";
import { Notice } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";
import { bacaNotif, COOKIE_NOTIF } from "@/lib/notif";
import { STAF_IDLE_MENIT, STAF_MAKS_JAM } from "@/lib/sesi-token-batas";
import { KELAS_GAYA_TOMBOL } from "@/lib/tampilan";

export const metadata: Metadata = { title: "Login staf (admin & superadmin)", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ keluar?: string; peran?: string; sesi?: string }> };

// Wireframe A01 + S01 digabung: satu halaman login untuk aktor Admin dan Superadmin, dengan pilihan peran.
export default async function LoginStafPage({ searchParams }: Props) {
  if (await getSession("superadmin")) redirect("/superadmin");
  if (await getSession("admin")) redirect("/admin");
  const { keluar, peran, sesi } = await searchParams;
  // Notifikasi titipan server (mis. "Anda sudah keluar dari panel admin").
  const notif = (await cookies()).get(COOKIE_NOTIF)?.value;
  const adaNotif = Boolean(bacaNotif(notif));
  return (
    <Notifikasi dariServer={notif} posisi="atas">
      <div className={`${KELAS_GAYA_TOMBOL} contents`}>
        <StaffLogin
          peranAwal={peran === "superadmin" ? "superadmin" : "admin"}
          pesan={
            sesi === "habis" ? (
              <Notice tone="peringatan">
                Sesi Anda berakhir otomatis karena {STAF_IDLE_MENIT / 60} jam tidak ada aktivitas atau sudah {STAF_MAKS_JAM} jam sejak masuk. Silakan masuk lagi.
              </Notice>
            ) : keluar && !adaNotif ? (
              <Notice tone="sukses">Anda sudah keluar dari panel.</Notice>
            ) : undefined
          }
        />
        <SorotTombol />
      </div>
    </Notifikasi>
  );
}
