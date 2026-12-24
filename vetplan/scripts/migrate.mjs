// Derleme sırasında veritabanı şemasını kurar (yalnızca ilk kez).
// Vercel + Supabase entegrasyonu POSTGRES_URL_NON_POOLING / POSTGRES_URL değişkenlerini otomatik ekler.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const MAIN_TABLE = "public.pets"; // VetPlan'a özgü tablo: varsa şema kurulu sayılır
const urls = [process.env.POSTGRES_URL_NON_POOLING, process.env.POSTGRES_URL, process.env.DATABASE_URL].filter(Boolean);
if (!urls.length) {
  console.log("[migrate] Veritabanı adresi yok, şema kurulumu atlandı. (SQL'i Supabase SQL Editor'den elle de çalıştırabilirsiniz.)");
  process.exit(0);
}

async function connect() {
  let last;
  for (const url of urls) {
    const u = new URL(url);
    const local = ["localhost", "127.0.0.1"].includes(u.hostname);
    u.search = ""; // sslmode, pgbouncer, supa gibi ekleri kaldır
    const client = new pg.Client({ connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
    try {
      await client.connect();
      console.log(`[migrate] Bağlandı: ${u.hostname}:${u.port || 5432}`);
      return client;
    } catch (e) {
      console.error(`[migrate] ${u.hostname}:${u.port || 5432} bağlantısı kurulamadı: ${e.message}`);
      last = e;
      await client.end().catch(() => {});
    }
  }
  throw last;
}

let client;
try {
  client = await connect();
  const { rows } = await client.query("select to_regclass($1) as t", [MAIN_TABLE]);
  if (rows[0].t) {
    console.log("[migrate] Şema zaten kurulu.");
  } else {
    const sql = fs.readFileSync(path.join(process.cwd(), "supabase/migrations/0001_init.sql"), "utf8");
    await client.query("begin");
    await client.query(sql);
    await client.query("commit");
    console.log("[migrate] Şema kuruldu.");
  }
} catch (e) {
  if (client) await client.query("rollback").catch(() => {});
  console.error("[migrate] Hata:", e.message);
  process.exit(1);
} finally {
  if (client) await client.end().catch(() => {});
}
