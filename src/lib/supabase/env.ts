// Vercel + Supabase entegrasyonu anahtarları farklı adlarla ekleyebilir; hepsini dene.
// StüdyoPlan'ın Supabase projesi. Bu iki değer tarayıcıya zaten gönderilir (gizli değildir);
// Vercel'deki ortam değişkenleri eksik kalırsa yedek olarak kullanılır.
const DEFAULT_URL = "https://jdflmcyhwhfgvdrejezg.supabase.co";
const DEFAULT_KEY = "sb_publishable_LpwurPmNcvI2hBKPUlyLJQ_1K5BXcIs";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  DEFAULT_KEY;
export const SUPABASE_READY = Boolean(SUPABASE_URL && SUPABASE_KEY);
