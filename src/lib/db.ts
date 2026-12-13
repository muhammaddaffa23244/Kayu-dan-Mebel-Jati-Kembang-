import "server-only";
import { Pool, type PoolClient, types } from "pg";

/*
 * Koneksi basis data PostgreSQL (Supabase). Kueri di seluruh aplikasi ditulis
 * dengan placeholder `?`; fungsi `sql()` mengubahnya menjadi `$1, $2, ...`
 * yang dipakai PostgreSQL, sehingga nilai selalu dikirim terpisah dari teks
 * SQL (parameterized query, mencegah SQL injection).
 */

// File .env yang disimpan dengan BOM (Notepad) membuat nama variabel
// pertama diawali karakter ﻿; keduanya diterima.
const databaseUrl = process.env.DATABASE_URL ?? process.env["﻿DATABASE_URL"];

// COUNT/SUM (bigint) dan DECIMAL (numeric) dikembalikan sebagai number, bukan string.
types.setTypeParser(types.builtins.INT8, (v) => Number(v));
types.setTypeParser(types.builtins.NUMERIC, (v) => Number(v));

const globalForDb = globalThis as unknown as { __jkPool?: Pool };

function createPool() {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum diisi pada file .env");
  }
  if (databaseUrl.startsWith("mysql://")) {
    throw new Error(
      "DATABASE_URL di .env masih menunjuk MySQL. Website kini memakai PostgreSQL (Supabase): " +
        "salin connection string \"Session pooler\" dari Supabase (tombol Connect) ke DATABASE_URL.",
    );
  }
  const lokal = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(databaseUrl);
  const url = new URL(databaseUrl);
  url.searchParams.delete("sslmode"); // SSL diatur lewat opsi di bawah
  return new Pool({
    connectionString: url.toString(),
    max: Number(process.env.DB_POOL_MAX) || 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    // Supabase mewajibkan SSL; database lokal (uji coba) tidak.
    ssl: lokal ? false : { rejectUnauthorized: false },
  });
}

export function getPool(): Pool {
  if (!globalForDb.__jkPool) {
    const pool = createPool();
    // Tanggal di laporan (mis. tanggal_bayar::date, CURRENT_DATE) dihitung menurut WIB, sama dengan tampilan website.
    pool.on("connect", (client) => {
      client.query("SET TIME ZONE 'Asia/Jakarta'").catch(() => {});
    });
    globalForDb.__jkPool = pool;
  }
  return globalForDb.__jkPool;
}

type Param = string | number | boolean | null | Date | Buffer;

/** Mengganti placeholder `?` menjadi `$n` (tanda `?` di dalam teks berkutip tidak diubah). */
export function sql(text: string): string {
  let n = 0;
  let out = "";
  let kutip: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (kutip) {
      if (c === kutip) kutip = null;
    } else if (c === "'" || c === '"') {
      kutip = c;
    } else if (c === "?") {
      out += `$${++n}`;
      continue;
    }
    out += c;
  }
  return out;
}

export type HasilEksekusi = { affectedRows: number; insertId: number; rows: Record<string, unknown>[] };

type Runner = Pick<Pool, "query"> | PoolClient;

async function jalankan<T>(runner: Runner, text: string, params: Param[]) {
  return runner.query<T & Record<string, unknown>>(sql(text), params);
}

function hasil(res: { rowCount: number | null; rows: Record<string, unknown>[] }): HasilEksekusi {
  const pertama = res.rows[0];
  // insertId tersedia bila INSERT memakai "RETURNING id_...".
  const insertId = pertama ? Number(Object.values(pertama)[0]) : 0;
  return { affectedRows: res.rowCount ?? 0, insertId, rows: res.rows };
}

/** SELECT yang mengembalikan banyak baris. Parameter selalu memakai placeholder `?`. */
export async function query<T>(text: string, params: Param[] = []): Promise<T[]> {
  const res = await jalankan<T>(getPool(), text, params);
  return res.rows as T[];
}

/** SELECT yang mengembalikan satu baris (atau null). */
export async function queryOne<T>(text: string, params: Param[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** INSERT / UPDATE / DELETE. */
export async function execute(text: string, params: Param[] = []): Promise<HasilEksekusi> {
  return hasil(await jalankan(getPool(), text, params));
}

/** Perintah di dalam satu transaksi. */
export type Tx = {
  query<T>(text: string, params?: Param[]): Promise<T[]>;
  queryOne<T>(text: string, params?: Param[]): Promise<T | null>;
  execute(text: string, params?: Param[]): Promise<HasilEksekusi>;
};

/** Menjalankan beberapa perintah dalam satu transaksi (BEGIN … COMMIT / ROLLBACK). */
export async function transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  const tx: Tx = {
    query: async <R,>(text: string, params: Param[] = []) => (await jalankan<R>(client, text, params)).rows as R[],
    queryOne: async <R,>(text: string, params: Param[] = []) => ((await jalankan<R>(client, text, params)).rows[0] as R) ?? null,
    execute: async (text: string, params: Param[] = []) => hasil(await jalankan(client, text, params)),
  };
  try {
    await client.query("BEGIN");
    const result = await fn(tx);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

/** Pelanggaran UNIQUE (mis. email sudah terdaftar). */
export function isDuplicateError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23505";
}

/** Data masih dirujuk tabel lain (FOREIGN KEY). */
export function isForeignKeyError(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "23503";
}
