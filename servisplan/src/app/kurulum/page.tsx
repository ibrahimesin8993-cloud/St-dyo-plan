import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/shop";

type S = { name: string; minutes: number; price: number; interval_km?: number; interval_months?: number; online?: boolean };
const SAMPLE: Record<string, S[]> = {
  oto_servis: [
    { name: "Periyodik bakım", minutes: 120, price: 4500, interval_km: 15000, interval_months: 12 },
    { name: "Yağ ve filtre değişimi", minutes: 60, price: 2500, interval_km: 10000, interval_months: 12 },
    { name: "Arıza tespiti (bilgisayar)", minutes: 30, price: 750 },
    { name: "Fren balata değişimi", minutes: 90, price: 1500 },
  ],
  lastikci: [
    { name: "Mevsimlik lastik değişimi (4 adet)", minutes: 45, price: 800, interval_months: 6 },
    { name: "Rot balans", minutes: 45, price: 900, interval_km: 10000 },
    { name: "Lastik tamiri", minutes: 30, price: 300 },
    { name: "Lastik oteli (sezonluk saklama)", minutes: 15, price: 1000, online: false },
  ],
  oto_yikama: [
    { name: "İç-dış yıkama", minutes: 45, price: 400 },
    { name: "Detaylı iç temizlik", minutes: 180, price: 2500 },
    { name: "Pasta cila", minutes: 240, price: 4000, interval_months: 6 },
    { name: "Seramik kaplama", minutes: 480, price: 12000, online: false },
  ],
  karma: [
    { name: "Periyodik bakım", minutes: 120, price: 4500, interval_km: 15000, interval_months: 12 },
    { name: "Mevsimlik lastik değişimi (4 adet)", minutes: 45, price: 800, interval_months: 6 },
    { name: "Rot balans", minutes: 45, price: 900 },
    { name: "İç-dış yıkama", minutes: 45, price: 400 },
  ],
};

async function createShop(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "oto_servis");
  const bays = Math.min(20, Math.max(1, Number(formData.get("bays")) || 1));
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("İşletme adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("İşletme türü seç."));
  const { data: sid, error } = await supabase.rpc("create_shop", { p_name: name, p_kind: kind, p_bays: bays });
  if (error || !sid) redirect("/kurulum?hata=" + encodeURIComponent("İşletme oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("services").insert(SAMPLE[kind].map((s) => ({ online: true, ...s, shop_id: sid })));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("shop_users").select("shop_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>İşletmeni oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createShop}>
        <label>İşletme adı<input name="name" required placeholder="Usta Oto Servis" /></label>
        <label>İşletme türü
          <select name="kind" defaultValue="oto_servis">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Aynı anda kaç araca bakabiliyorsun? (lift / kanal / yıkama alanı)
          <input name="bays" type="number" min={1} max={20} defaultValue={2} required />
        </label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>İşletme türüme uygun örnek hizmetleri (süre, ücret ve bakım aralığıyla) ekle</span>
        </label>
        <button style={{ width: "100%" }}>İşletmeyi oluştur</button>
      </form>
    </div>
  );
}
