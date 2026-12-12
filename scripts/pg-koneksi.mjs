// Koneksi PostgreSQL (Supabase) untuk skrip CLI. Kueri memakai placeholder `?`
// seperti di aplikasi; diubah menjadi $1, $2, ... sebelum dikirim.
import pg from "pg";

pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number(v));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => Number(v));

export function bacaDatabaseUrl() {
  // File .env yang disimpan Notepad dengan BOM membuat nama variabel pertama diawali ﻿.
  const url = process.env.DATABASE_URL ?? process.env["﻿DATABASE_URL"];
  if (!url) {
    console.error("DATABASE_URL belum diisi di file .env");
    process.exit(1);
  }
  return url;
}

function ubahPlaceholder(text) {
  let n = 0;
  let kutip = null;
  let out = "";
  for (const c of text) {
    if (kutip) {
      if (c === kutip) kutip = null;
    } else if (c === "'" || c === '"') kutip = c;
    else if (c === "?") {
      out += `$${++n}`;
      continue;
    }
    out += c;
  }
  return out;
}

export async function hubungkan(databaseUrl = bacaDatabaseUrl()) {
  const lokal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(databaseUrl);
  const url = new URL(databaseUrl);
  url.searchParams.delete("sslmode");
  const client = new pg.Client({ connectionString: url.toString(), ssl: lokal ? false : { rejectUnauthorized: false } });
  await client.connect();
  return {
    client,
    /** Menjalankan kueri; mengembalikan { rows, rowCount }. */
    q: (text, params = []) => client.query(params.length ? ubahPlaceholder(text) : text, params),
    end: () => client.end(),
  };
}
