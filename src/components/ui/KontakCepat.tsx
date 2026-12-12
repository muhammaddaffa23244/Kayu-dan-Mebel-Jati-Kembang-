import { tautanWhatsApp } from "@/lib/format";
import { Icon } from "./Icon";

/** Tombol cepat untuk menghubungi pelanggan/penanya dari panel: WhatsApp (pesan terisi) dan email. */
export function KontakCepat({
  noHp,
  email,
  pesan,
  subjek,
  labelWa = "WhatsApp",
}: {
  noHp?: string | null;
  email?: string | null;
  pesan: string;
  subjek: string;
  labelWa?: string;
}) {
  const wa = tautanWhatsApp(noHp, pesan);
  if (!wa && !email) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm gap-1.5">
          <Icon name="chat" className="h-4 w-4 text-green-700" /> {labelWa}
        </a>
      )}
      {email && (
        <a
          href={`mailto:${email}?subject=${encodeURIComponent(subjek)}&body=${encodeURIComponent(pesan)}`}
          className="btn-outline btn-sm gap-1.5"
        >
          <Icon name="struk" className="h-4 w-4" /> Email
        </a>
      )}
    </div>
  );
}
