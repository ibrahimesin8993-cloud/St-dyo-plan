import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, type Kind } from "@/lib/util";

type S = { name: string; unit?: string; price: number; min_price?: number; minutes: number; unit_minutes?: number; info?: string; checklist: string[] };
const EV = ["Mutfak tezgâhı ve ocak", "Dolap kapakları ve beyaz eşya dışı", "Banyo ve tuvalet dezenfeksiyonu", "Toz alma", "Halı ve zemin süpürme", "Zemin silme", "Çöplerin atılması"];
const DETAY = [...EV, "Cam içleri ve çerçeveler", "Kapı, pervaz ve süpürgelik", "Fırın ve davlumbaz içi", "Balkon"];
const OFIS = ["Masa ve ekran tozu", "Çöp kovaları", "Mutfak ve bulaşık", "Tuvaletler, sabun ve kâğıt tamamlama", "Zemin süpürme ve silme", "Kapı kolları"];
const BINA = ["Merdiven süpürme ve silme", "Korkuluklar", "Asansör içi ve aynası", "Giriş kapısı camı", "Posta kutuları", "Çöp alanı"];
/** Türe göre örnek hizmetler. Fiyat ve süreler örnektir. */
const SAMPLE: Record<Kind, S[]> = {
  ev: [
    { name: "Ev temizliği 1+1", price: 2500, minutes: 240, info: "2 kişilik ekip, malzeme dahil", checklist: EV },
    { name: "Ev temizliği 2+1", price: 3000, minutes: 300, info: "2 kişilik ekip, malzeme dahil", checklist: EV },
    { name: "Ev temizliği 3+1", price: 3600, minutes: 360, info: "2 kişilik ekip, malzeme dahil", checklist: EV },
    { name: "Taşınma / boş ev temizliği", unit: "m2", price: 50, min_price: 4000, minutes: 60, unit_minutes: 3, info: "Dolap içleri ve camlar dahil", checklist: DETAY },
  ],
  ofis: [
    { name: "Ofis temizliği", unit: "m2", price: 15, min_price: 1500, minutes: 60, unit_minutes: 0.8, info: "Mesai öncesi ya da sonrası", checklist: OFIS },
    { name: "Haftalık detaylı ofis temizliği", unit: "m2", price: 25, min_price: 2500, minutes: 60, unit_minutes: 1.4, checklist: [...OFIS, "Cam içleri", "Koltuk ve halı süpürme"] },
    { name: "Dış cephe cam silme", unit: "m2", price: 40, min_price: 3000, minutes: 60, unit_minutes: 1.5, checklist: ["Güvenlik şeridi", "Cam dışları", "Çerçeve ve denizlik"] },
  ],
  bina: [
    { name: "Merdiven ve giriş temizliği", price: 1200, minutes: 90, info: "5 kata kadar", checklist: BINA },
    { name: "Büyük bina ortak alan", price: 2200, minutes: 180, info: "6 kat ve üzeri", checklist: [...BINA, "Otopark süpürme"] },
    { name: "Bahçe ve otopark yıkama", price: 2500, minutes: 180, checklist: ["Süpürme", "Basınçlı suyla yıkama", "Izgara ve giderler"] },
  ],
  yikama: [
    { name: "Koltuk yıkama", unit: "adet", price: 450, min_price: 1500, minutes: 30, unit_minutes: 25, info: "Yerinde, vakumlu makineyle. Kuruma 4–6 saat", checklist: ["Leke ön uygulama", "Vakumlu yıkama", "Müşteriyle son kontrol"] },
    { name: "Yatak yıkama", unit: "adet", price: 900, min_price: 1500, minutes: 30, unit_minutes: 45, checklist: ["Vakumla toz alma", "Yıkama", "Kurutma"] },
    { name: "Yerinde halı yıkama", unit: "m2", price: 90, min_price: 1800, minutes: 30, unit_minutes: 4, checklist: ["Süpürme", "Şampuanlı yıkama", "Su çekme"] },
  ],
};

async function createFirm(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "ev") as Kind;
  const teams = Math.min(20, Math.max(1, Math.round(Number(formData.get("teams"))) || 1));
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Firma adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Ağırlıklı işini seç."));
  const { data: fid, error } = await supabase.rpc("create_firm", { p_name: name, p_kind: kind });
  if (error || !fid) redirect("/kurulum?hata=" + encodeURIComponent("Firma oluşturulamadı, tekrar dene."));
  await supabase.from("teams").insert([...Array(teams)].map((_, i) => ({ firm_id: fid, name: `Ekip ${i + 1}`, sort: i + 1 })));
  if (formData.get("ornek") === "on") await supabase.from("services").insert(SAMPLE[kind].map((x, i) => ({ firm_id: fid, unit: "is", min_price: 0, unit_minutes: 0, info: null, ...x, sort: i + 1 })));
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("firm_users").select("firm_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Firmanı oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form action={createFirm}>
        <label>Firma adı<input name="name" required minLength={2} maxLength={80} placeholder="Pırıl Temizlik" /></label>
        <label>Ağırlıklı işin
          <select name="kind" defaultValue="ev">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Aynı anda kaç ekip sahaya çıkıyor?<input type="number" name="teams" min={1} max={20} defaultValue={2} required /></label>
        <label className="check"><input type="checkbox" name="ornek" defaultChecked /><span>Örnek hizmetleri, fiyatları ve kontrol listelerini ekle. Fiyatlar örnektir, Hizmetler sayfasından değiştir.</span></label>
        <button style={{ width: "100%" }}>Firmayı oluştur</button>
      </form>
    </div>
  );
}
