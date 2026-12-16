// Derleme sırasında veritabanı şemasını kurar (yalnızca ilk kez).
// Vercel + Supabase entegrasyonu POSTGRES_URL_NON_POOLING değişkenini otomatik ekler.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL;
if (!url) {
  console.log("[migrate] Veritabanı adresi yok, şema kurulumu atlandı. (SQL'i Supabase SQL Editor'den elle de çalıştırabilirsiniz.)");
  process.exit(0);
}

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const client = new pg.Client({ connectionString: url.replace(/[?&]sslmode=[^&]*/, ""), ssl: local ? false : { rejectUnauthorized: false } });
try {
  await client.connect();
  const { rows } = await client.query("select to_regclass('public.centers') as t");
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
  try { await client.query("rollback"); } catch {}
  console.error("[migrate] Hata:", e.message);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
