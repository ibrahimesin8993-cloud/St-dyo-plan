import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, type Kind } from "@/lib/util";

/** Türe göre örnek odalar: [ilk ad, tür, kişi, adet, gecelik ₺, hafta sonu ₺, açıklama]. Fiyatlar örnektir. */
const SAMPLE: Record<Kind, [string, string, number, number, number, number | null, string][]> = {
  pansiyon: [["101", "Çift kişilik oda", 2, 4, 2000, 2400, "Klima, özel banyo"], ["201", "Üç kişilik oda", 3, 2, 2600, 3000, "Klima, balkon"], ["301", "Aile odası", 4, 2, 3200, 3800, "İki yatak odası"]],
  butik_otel: [["101", "Standart oda", 2, 5, 3500, 4200, "Fransız yatak"], ["201", "Deluxe oda", 3, 3, 4500, 5400, "Balkon, manzara"], ["301", "Süit", 4, 1, 6500, 7800, "Oturma alanı"]],
  bungalov: [["Bungalov 1", "Bungalov", 2, 4, 4000, 5500, "Jakuzi, şömine"], ["Aile 1", "Aile bungalovu", 5, 2, 6000, 8000, "İki yatak odası, mutfak"]],
  apart: [["Daire 1", "1+1 daire", 3, 4, 2500, 2900, "Mutfak, çamaşır makinesi"], ["Daire 5", "2+1 daire", 5, 2, 3500, 4000, "İki yatak odası, mutfak"]],
  kamp: [["Çadır 1", "Glamping çadırı", 2, 5, 2500, 3200, "Yatak, elektrik"], ["Karavan 1", "Karavan yeri", 4, 4, 1000, 1200, "Elektrik, su"]],
};

async function createInn(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "pansiyon") as Kind;
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Tesis adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Tesis türünü seç."));
  const { data: iid, error } = await supabase.rpc("create_inn", { p_name: name, p_kind: kind });
  if (error || !iid) redirect("/kurulum?hata=" + encodeURIComponent("Tesis oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    let sort = 0;
    await supabase.from("rooms").insert(SAMPLE[kind].flatMap(([first, k, capacity, count, price, weekend_price, info]) =>
      [...Array(count)].map((_, i) => ({ inn_id: iid, name: first.replace(/\d+$/, (n) => String(Number(n) + i)), kind: k, capacity, price, weekend_price, info, sort: ++sort }))));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("inn_users").select("inn_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Tesisini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form action={createInn}>
        <label>Tesis adı<input name="name" required minLength={2} maxLength={80} placeholder="Zeytin Dalı Pansiyon" /></label>
        <label>Tür
          <select name="kind" defaultValue="pansiyon">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <p className="muted" style={{ fontSize: 13 }}>Örnek oda ve fiyatlar başlaman içindir; Odalar ve fiyatlar sayfasından kendi odalarınla değiştir.</p>
        <label className="check"><input type="checkbox" name="ornek" defaultChecked /><span>Türüme uygun örnek odaları ve fiyatları ekle</span></label>
        <button style={{ width: "100%" }}>Tesisi oluştur</button>
      </form>
    </div>
  );
}
