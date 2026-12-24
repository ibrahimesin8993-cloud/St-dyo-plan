import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/salon";

const SAMPLE: Record<string, { name: string; minutes: number; price: number }[]> = {
  kuafor: [
    { name: "Fön", minutes: 30, price: 400 },
    { name: "Saç kesim + fön", minutes: 60, price: 900 },
    { name: "Dip boya", minutes: 90, price: 1500 },
    { name: "Röfle / ombre", minutes: 180, price: 3500 },
    { name: "Keratin bakım", minutes: 120, price: 3000 },
    { name: "Kaş alımı", minutes: 15, price: 200 },
  ],
  berber: [
    { name: "Saç kesimi", minutes: 30, price: 400 },
    { name: "Sakal tıraşı", minutes: 20, price: 250 },
    { name: "Saç + sakal", minutes: 45, price: 600 },
    { name: "Çocuk tıraşı", minutes: 20, price: 300 },
    { name: "Cilt bakımı", minutes: 30, price: 500 },
  ],
  unisex: [
    { name: "Kadın saç kesim + fön", minutes: 60, price: 900 },
    { name: "Erkek saç kesimi", minutes: 30, price: 450 },
    { name: "Fön", minutes: 30, price: 400 },
    { name: "Dip boya", minutes: 90, price: 1500 },
    { name: "Sakal tıraşı", minutes: 20, price: 250 },
  ],
};

async function createSalon(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "kuafor");
  const staff = String(formData.get("staff") || "").trim();
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Salon adı en az 2 karakter olmalı."));
  if (staff.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Adını yaz (takvimde ilk personel olarak görünür)."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Salon türünü seç."));
  const { data: sid, error } = await supabase.rpc("create_salon", { p_name: name, p_kind: kind, p_staff_name: staff });
  if (error || !sid) redirect("/kurulum?hata=" + encodeURIComponent("Salon oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("services").insert(SAMPLE[kind].map((s) => ({ ...s, salon_id: sid })));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("salon_users").select("salon_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Salonunu oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createSalon}>
        <label>Salon adı<input name="name" required placeholder="Ayşe Kuaför" /></label>
        <label>Salon türü
          <select name="kind" defaultValue="kuafor">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Adın (takvimde ilk usta olarak görünür)<input name="staff" required placeholder="Ayşe" /></label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Salon türüme uygun örnek hizmetleri (süre ve fiyatlarıyla) ekle</span>
        </label>
        <button style={{ width: "100%" }}>Salonu oluştur</button>
      </form>
    </div>
  );
}
