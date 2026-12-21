import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/venue";

type Sample = { name: string; sport: string; slot_minutes: number; price: number; peak_price: number | null; peak_from: number; sort: number };
const SAMPLE: Record<string, Sample[]> = {
  halisaha: [
    { name: "1. Saha (kapalı)", sport: "futbol", slot_minutes: 60, price: 1800, peak_price: 2400, peak_from: 18, sort: 1 },
    { name: "2. Saha (açık)", sport: "futbol", slot_minutes: 60, price: 1500, peak_price: 2000, peak_from: 18, sort: 2 },
  ],
  tenis: [
    { name: "Kort 1 (toprak)", sport: "tenis", slot_minutes: 60, price: 600, peak_price: 800, peak_from: 18, sort: 1 },
    { name: "Kort 2 (sert zemin)", sport: "tenis", slot_minutes: 60, price: 500, peak_price: 700, peak_from: 18, sort: 2 },
  ],
  padel: [
    { name: "Padel 1", sport: "padel", slot_minutes: 90, price: 1200, peak_price: 1600, peak_from: 18, sort: 1 },
    { name: "Padel 2", sport: "padel", slot_minutes: 90, price: 1200, peak_price: 1600, peak_from: 18, sort: 2 },
  ],
  karma: [
    { name: "Halı saha", sport: "futbol", slot_minutes: 60, price: 1600, peak_price: 2200, peak_from: 18, sort: 1 },
    { name: "Tenis kortu", sport: "tenis", slot_minutes: 60, price: 600, peak_price: 800, peak_from: 18, sort: 2 },
    { name: "Padel kortu", sport: "padel", slot_minutes: 90, price: 1200, peak_price: 1600, peak_from: 18, sort: 3 },
  ],
};

async function createVenue(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "halisaha");
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Tesis adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Tesis türünü seç."));
  const { data: vid, error } = await supabase.rpc("create_venue", { p_name: name, p_kind: kind });
  if (error || !vid) redirect("/kurulum?hata=" + encodeURIComponent("Tesis oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("fields").insert(SAMPLE[kind].map((s) => ({ ...s, venue_id: vid })));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("venue_users").select("venue_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Tesisini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createVenue}>
        <label>Tesis adı<input name="name" required placeholder="Yeşilvadi Halı Saha" /></label>
        <label>Tesis türü
          <select name="kind" defaultValue="halisaha">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Tesis türüme uygun örnek sahaları (süre, gündüz ve akşam fiyatıyla) ekle</span>
        </label>
        <button style={{ width: "100%" }}>Tesisi oluştur</button>
      </form>
    </div>
  );
}
