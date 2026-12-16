import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function createStudio(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Stüdyo adı en az 2 karakter olmalı."));
  const { data: sid, error } = await supabase.rpc("create_studio", { p_name: name });
  if (error || !sid) redirect("/kurulum?hata=" + encodeURIComponent("Stüdyo oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("plans").insert([
      { studio_id: sid, name: "4 ders deneme", credits: 4, days: 30, price: 1800 },
      { studio_id: sid, name: "8 ders reformer", credits: 8, days: 30, price: 3200 },
      { studio_id: sid, name: "12 ders reformer", credits: 12, days: 45, price: 4400 },
    ]);
    await supabase.from("classes").insert([
      { studio_id: sid, title: "Reformer başlangıç", coach: "", day: 0, start_time: "09:00", cap: 6 },
      { studio_id: sid, title: "Reformer orta", coach: "", day: 1, start_time: "19:00", cap: 6 },
      { studio_id: sid, title: "Mat pilates", coach: "", day: 2, start_time: "18:30", cap: 12 },
      { studio_id: sid, title: "Reformer başlangıç", coach: "", day: 3, start_time: "09:00", cap: 6 },
      { studio_id: sid, title: "Reformer hafta sonu", coach: "", day: 5, start_time: "11:00", cap: 6 },
    ]);
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("studio_users").select("studio_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Stüdyonu oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createStudio}>
        <label>Stüdyo adı<input name="name" required placeholder="Ayla Pilates Studio" /></label>
        <label style={{ display: "flex", gap: 8 }}>
          <input type="checkbox" name="ornek" defaultChecked style={{ width: 20, minHeight: 20 }} />
          <span>Başlangıç için örnek paketler ve haftalık ders programı ekle</span>
        </label>
        <button style={{ width: "100%" }}>Stüdyoyu oluştur</button>
      </form>
    </div>
  );
}
