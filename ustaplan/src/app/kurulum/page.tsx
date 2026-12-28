import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, type Kind } from "@/lib/util";

type S = { name: string; pricing?: string; price: number; minutes: number; warranty_months?: number; info?: string; checklist?: string[] };
type M = { name: string; unit: string; cost: number; price: number; min_stock: number; warranty_months?: number };
const KESIF: S = { name: "Keşif ve fiyat teklifi", pricing: "kesif", price: 0, minutes: 60, info: "Yerinde bakıp yazılı teklif veriyoruz", checklist: ["Ölçü al", "Fotoğrafını çek", "Müşterinin isteğini not et"] };
/** Türe göre örnek hizmet ve malzemeler. Fiyatlar örnektir. */
const SAMPLE: Record<Kind, { services: S[]; materials: M[] }> = {
  tesisat: {
    services: [
      { name: "Tıkanıklık açma", pricing: "baslayan", price: 1500, minutes: 90, warranty_months: 1, info: "Makineyle, kırmadan", checklist: ["Gideri aç", "Su akışını dene", "Çevreyi temizle"] },
      { name: "Su kaçağı tespiti", price: 2500, minutes: 120, info: "Cihazla, kırmadan", checklist: ["Sayaç testi", "Dinleme cihazı", "Kaçak noktasını işaretle"] },
      { name: "Musluk / batarya değişimi", price: 900, minutes: 60, warranty_months: 12, info: "İşçilik, malzeme hariç", checklist: ["Vanayı kapat", "Eskiyi sök", "Yeniyi tak", "Sızdırmazlık testi"] },
      KESIF,
    ],
    materials: [
      { name: "PPR boru 25 mm", unit: "metre", cost: 35, price: 60, min_stock: 20 }, { name: "PPR dirsek 25 mm", unit: "adet", cost: 9, price: 20, min_stock: 20 }, { name: "Küresel vana 1/2", unit: "adet", cost: 140, price: 250, min_stock: 4, warranty_months: 24 },
      { name: "Lavabo bataryası", unit: "adet", cost: 1100, price: 1750, min_stock: 1, warranty_months: 24 }, { name: "Teflon bant", unit: "adet", cost: 12, price: 25, min_stock: 10 },
    ],
  },
  klima: {
    services: [
      { name: "Klima bakımı", price: 1500, minutes: 60, warranty_months: 1, info: "İç ve dış ünite, gaz kontrolü dahil", checklist: ["Filtre temizliği", "Serpantin yıkama", "Drenaj hattı", "Gaz basıncı ölçümü", "Soğutma testi"] },
      { name: "Klima montajı", pricing: "baslayan", price: 3500, minutes: 180, warranty_months: 12, info: "4 metreye kadar borulama dahil", checklist: ["Montaj sacı", "Boru hattı ve vakum", "Kaçak testi", "Çalıştırma", "Müşteriye anlatım"] },
      { name: "Arıza tespiti", price: 1000, minutes: 60, info: "Parça ve onarım ayrıca fiyatlanır", checklist: ["Hata kodu", "Elektrik ölçümü", "Gaz ölçümü"] },
      KESIF,
    ],
    materials: [
      { name: "Bakır boru 1/4 - 3/8", unit: "metre", cost: 320, price: 520, min_stock: 15 }, { name: "R32 gaz", unit: "kg", cost: 650, price: 1200, min_stock: 3 }, { name: "Drenaj hortumu", unit: "metre", cost: 18, price: 40, min_stock: 20 },
      { name: "Dış ünite ayağı", unit: "takım", cost: 280, price: 500, min_stock: 3 }, { name: "Kapasitör 35 µF", unit: "adet", cost: 160, price: 400, min_stock: 4, warranty_months: 6 },
    ],
  },
  elektrik: {
    services: [
      { name: "Elektrik arızası", pricing: "baslayan", price: 1200, minutes: 90, warranty_months: 3, info: "Aynı gün servis", checklist: ["Sigorta panosu", "Hat ölçümü", "Onarım", "Son kontrol"] },
      { name: "Avize / armatür montajı", price: 600, minutes: 45, warranty_months: 6, checklist: ["Enerjiyi kes", "Montaj", "Test"] },
      { name: "Pano yenileme", pricing: "baslayan", price: 6500, minutes: 300, warranty_months: 24, checklist: ["Etiketleme", "Kaçak akım rölesi", "Yük dengesi", "Topraklama ölçümü"] },
      KESIF,
    ],
    materials: [
      { name: "NYM kablo 3x2,5", unit: "metre", cost: 38, price: 60, min_stock: 50 }, { name: "Otomatik sigorta 16 A", unit: "adet", cost: 90, price: 180, min_stock: 6, warranty_months: 24 }, { name: "Kaçak akım rölesi 40 A", unit: "adet", cost: 850, price: 1400, min_stock: 2, warranty_months: 24 },
      { name: "Priz", unit: "adet", cost: 85, price: 160, min_stock: 10, warranty_months: 24 }, { name: "Klemens", unit: "paket", cost: 45, price: 90, min_stock: 3 },
    ],
  },
  tadilat: {
    services: [
      { ...KESIF, name: "Banyo / mutfak keşfi", minutes: 90 },
      { ...KESIF, name: "Boya badana keşfi" },
      { name: "Usta günlüğü", price: 4500, minutes: 480, info: "Küçük tamiratlar için, malzeme hariç", checklist: ["Yapılacakları müşteriyle gez", "Bitince birlikte kontrol"] },
    ],
    materials: [
      { name: "Seramik yapıştırıcı 25 kg", unit: "torba", cost: 190, price: 300, min_stock: 5 }, { name: "Derz dolgu", unit: "kg", cost: 45, price: 80, min_stock: 5 }, { name: "Silikonlu iç cephe boyası 15 lt", unit: "adet", cost: 2400, price: 3300, min_stock: 1 },
      { name: "Alçı 25 kg", unit: "torba", cost: 130, price: 210, min_stock: 4 }, { name: "Maskeleme bandı", unit: "adet", cost: 35, price: 60, min_stock: 6 },
    ],
  },
};

async function createFirm(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "tesisat") as Kind;
  const teams = Math.min(20, Math.max(1, Math.round(Number(formData.get("teams"))) || 1));
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Firma adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Ağırlıklı işini seç."));
  const { data: fid, error } = await supabase.rpc("create_firm", { p_name: name, p_kind: kind });
  if (error || !fid) redirect("/kurulum?hata=" + encodeURIComponent("Firma oluşturulamadı, tekrar dene."));
  await supabase.from("teams").insert([...Array(teams)].map((_, i) => ({ firm_id: fid, name: `Ekip ${i + 1}`, sort: i + 1 })));
  if (formData.get("ornek") === "on") {
    await supabase.from("services").insert(SAMPLE[kind].services.map((x, i) => ({ firm_id: fid, pricing: "sabit", warranty_months: 0, info: null, checklist: [], ...x, sort: i + 1 })));
    await supabase.from("materials").insert(SAMPLE[kind].materials.map((x) => ({ firm_id: fid, warranty_months: 0, ...x })));
  }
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
        <label>Firma adı<input name="name" required minLength={2} maxLength={80} placeholder="Akın Teknik" /></label>
        <label>Ağırlıklı işin
          <select name="kind" defaultValue="tesisat">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Aynı anda kaç ekip sahaya çıkıyor?<input type="number" name="teams" min={1} max={20} defaultValue={2} required /></label>
        <label className="check"><input type="checkbox" name="ornek" defaultChecked /><span>Örnek hizmetleri ve malzemeleri ekle. Fiyatlar örnektir, sonra kendi fiyatlarını yaz.</span></label>
        <button style={{ width: "100%" }}>Firmayı oluştur</button>
      </form>
    </div>
  );
}
