import { redirect } from "next/navigation";

// Alamat lama. Admin dan Superadmin kini memakai satu halaman Login staf.
export default function LoginLama() {
  redirect("/staf/login?peran=superadmin");
}
