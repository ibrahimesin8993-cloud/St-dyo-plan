import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, type Kind } from "@/lib/util";

/** Türe göre örnek masalar: [ön ek, bölüm, kişi, adet, online en az kişi] */
const SAMPLE: Record<Kind, [string, string, number, number, number][]> = {
  restoran: [["S", "Salon", 2, 3, 1], ["M", "Salon", 4, 4, 1], ["B", "Bahçe", 4, 2, 1], ["U", "Salon", 8, 1, 5]],
  meyhane: [["M", "Salon", 4, 5, 2], ["L", "Salon", 6, 2, 4], ["B", "Bahçe", 4, 2, 2], ["U", "Salon", 10, 1, 7]],
  ocakbasi: [["O", "Ocakbaşı", 2, 4, 1], ["M", "Salon", 4, 4, 1], ["U", "Salon", 8, 1, 5]],
  kafe: [["K", "Salon", 2, 5, 1], ["M", "Salon", 4, 3, 1], ["T", "Teras", 4, 2, 1]],
  kahvalti: [["M", "Salon", 4, 5, 1], ["B", "Bahçe", 4, 3, 1], ["U", "Bahçe", 8, 1, 5]],
};

async function createRestaurant(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "restoran") as Kind;
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("İşletme adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("İşletme türünü seç."));
  const { data: rid, error } = await supabase.rpc("create_restaurant", { p_name: name, p_kind: kind });
  if (error || !rid) redirect("/kurulum?hata=" + encodeURIComponent("İşletme oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    let sort = 0;
    await supabase.from("tables").insert(SAMPLE[kind].flatMap(([p, area, seats, count, min_party]) =>
      [...Array(count)].map((_, i) => ({ restaurant_id: rid, name: `${p}${i + 1}`, area, seats, min_party, sort: ++sort }))));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("restaurant_users").select("restaurant_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>İşletmeni oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form action={createRestaurant}>
        <label>İşletme adı<input name="name" required minLength={2} maxLength={80} placeholder="Mavi Köşe Meyhane" /></label>
        <label>Tür
          <select name="kind" defaultValue="restoran">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <p className="muted" style={{ fontSize: 13 }}>Çalışma saatleri ve masa süresi türüne göre gelir (ör. meyhane 17:00–02:00, 3 saat). Ayarlar&apos;dan değiştirirsin.</p>
        <label className="check"><input type="checkbox" name="ornek" defaultChecked /><span>Türüme uygun örnek masaları ekle</span></label>
        <button style={{ width: "100%" }}>İşletmeyi oluştur</button>
      </form>
    </div>
  );
}
