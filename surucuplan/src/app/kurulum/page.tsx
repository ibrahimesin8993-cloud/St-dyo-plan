import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Direksiyon ders saatleri MTSK yönetmeliği m.7'deki asgari sürelerdir; fiyatlar örnektir.
const SAMPLE = [
  { name: "B sınıfı manuel", license: "B", drive_hours: 14, price: 22000, sort: 1 },
  { name: "B sınıfı otomatik", license: "B", drive_hours: 14, price: 24000, sort: 2 },
  { name: "A2 sınıfı motosiklet", license: "A2", drive_hours: 12, price: 15000, sort: 3 },
];

async function createSchool(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const fail = (m: string): never => redirect("/kurulum?hata=" + encodeURIComponent(m));
  const supabase = await createClient();
  if (g("name").length < 2) fail("Kurs adı en az 2 karakter olmalı.");
  const { data: sid, error } = await supabase.rpc("create_school", { p_name: g("name"), p_city: g("city"), p_phone: g("phone") });
  if (error || !sid) fail("Kurs oluşturulamadı, tekrar dene.");
  if (f.get("ornek") === "on") await supabase.from("packages").insert(SAMPLE.map((p) => ({ ...p, school_id: sid })));
  let vehicle_id: string | null = null;
  if (g("plate").length >= 2) {
    const { data } = await supabase.from("vehicles").insert({ school_id: sid, plate: g("plate").toLocaleUpperCase("tr-TR").slice(0, 15) }).select("id").single();
    vehicle_id = data?.id ?? null;
  }
  if (g("teacher").length >= 2) await supabase.from("instructors").insert({ school_id: sid, name: g("teacher").slice(0, 80), vehicle_id });
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("school_users").select("school_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Kursunu oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createSchool}>
        <label>Kurs adı<input name="name" required minLength={2} maxLength={80} placeholder="Güven Sürücü Kursu" /></label>
        <label>İl / ilçe<input name="city" placeholder="Bursa / Nilüfer" /></label>
        <label>Kurs telefonu<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
        <label>İlk usta öğretici (isteğe bağlı)<input name="teacher" maxLength={80} placeholder="Ad soyad" /></label>
        <label>İlk araç plakası (isteğe bağlı)<input name="plate" maxLength={15} placeholder="16 ABC 123" /></label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Örnek paketleri ekle (B manuel, B otomatik, A2). Ücretleri sonra değiştirirsin.</span>
        </label>
        <button style={{ width: "100%" }}>Kursu oluştur</button>
      </form>
    </div>
  );
}
