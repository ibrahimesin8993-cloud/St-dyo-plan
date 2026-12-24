import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Kontenjanlar özel kreş yönetmeliği m.42'deki üst sınırlardır (0-24 ay: 10, 25-66 ay: 20); ücretler örnektir.
const SAMPLE = [
  { name: "Minikler", ages: "0-24 ay", capacity: 10, monthly_fee: 28000, sort: 1 },
  { name: "Papatyalar", ages: "25-48 ay", capacity: 20, monthly_fee: 25000, sort: 2 },
  { name: "Güneşler", ages: "49-66 ay", capacity: 20, monthly_fee: 25000, sort: 3 },
];

async function createSchool(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const fail = (m: string): never => redirect("/kurulum?hata=" + encodeURIComponent(m));
  const supabase = await createClient();
  if (g("name").length < 2) fail("Okul adı en az 2 karakter olmalı.");
  const { data: sid, error } = await supabase.rpc("create_school", { p_name: g("name"), p_city: g("city"), p_phone: g("phone") });
  if (error || !sid) fail("Okul oluşturulamadı, tekrar dene.");
  if (f.get("ornek") === "on") await supabase.from("classes").insert(SAMPLE.map((c) => ({ ...c, school_id: sid })));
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
      <h1>Okulunu oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createSchool}>
        <label>Okul adı<input name="name" required minLength={2} maxLength={80} placeholder="Gökkuşağı Anaokulu" /></label>
        <label>İl / ilçe<input name="city" placeholder="Bursa / Nilüfer" /></label>
        <label>Okul telefonu<input name="phone" type="tel" placeholder="05xx xxx xx xx" /></label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Örnek sınıfları ekle (Minikler, Papatyalar, Güneşler). Adları ve ücretleri sonra değiştirirsin.</span>
        </label>
        <button style={{ width: "100%" }}>Okulu oluştur</button>
      </form>
    </div>
  );
}
