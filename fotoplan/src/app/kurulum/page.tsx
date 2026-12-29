import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, type Kind } from "@/lib/util";

type P = { name: string; price: number; deposit: number; cost?: number; minutes: number; people?: number; needs_room?: boolean; select_limit?: number; has_print?: boolean; delivery_days: number; info?: string; includes: string[]; checklist?: string[] };
const DIS: P = { name: "Dış çekim", price: 12000, deposit: 3000, minutes: 180, select_limit: 25, delivery_days: 20, info: "Gelin ve damat, tek mekân", includes: ["25 rötuşlu fotoğraf", "Bütün kareler dijital"], checklist: ["Mekân izni", "Çift portresi", "Tek kişilik kareler", "Detaylar"] };
const VESIKALIK: P = { name: "Biyometrik / vesikalık", price: 350, deposit: 0, minutes: 15, needs_room: true, delivery_days: 0, info: "Aynı gün teslim", includes: ["8 baskı", "Dijital kopya"] };
const AILE: P = { name: "Aile çekimi", price: 5500, deposit: 1500, cost: 400, minutes: 90, needs_room: true, select_limit: 15, has_print: true, delivery_days: 15, info: "Stüdyoda, 6 kişiye kadar", includes: ["15 rötuşlu fotoğraf", "1 adet 30x40 baskı"], checklist: ["Hep birlikte", "Çocuklar", "Doğal anlar"] };
const BEBEK: P = { name: "Yenidoğan çekimi", price: 7500, deposit: 2000, cost: 700, minutes: 180, needs_room: true, select_limit: 15, has_print: true, delivery_days: 20, info: "Bebeğin uykusuna göre rahat tempoda", includes: ["15 rötuşlu fotoğraf", "20x20 albüm"], checklist: ["Oda sıcaklığı", "Sarma ve battaniyeler", "Aile ile kareler", "El ve ayak detayları"] };
/** Türe göre örnek paketler. Fiyatlar örnektir. */
const SAMPLE: Record<Kind, P[]> = {
  dugun: [
    { name: "Düğün hikâyesi", price: 32000, deposit: 8000, cost: 4500, minutes: 480, people: 2, select_limit: 50, has_print: true, delivery_days: 45, info: "Hazırlıktan ilk dansa kadar, iki fotoğrafçı", includes: ["50 rötuşlu fotoğraf", "30x60 panoramik albüm", "2 aile albümü", "Bütün kareler dijital"], checklist: ["Gelin hazırlığı", "Yüzük ve detaylar", "İlk karşılaşma", "Aile fotoğrafları", "Nikâh ve imza", "İlk dans", "Pasta"] },
    DIS,
    { name: "Nişan / kına", price: 14000, deposit: 3500, minutes: 240, select_limit: 30, delivery_days: 20, info: "Tek fotoğrafçı, 4 saat", includes: ["30 rötuşlu fotoğraf", "Bütün kareler dijital"], checklist: ["Söz tepsisi", "Yüzük takma", "Masa kareleri"] },
  ],
  studyo: [VESIKALIK, AILE, { ...DIS, name: "Dış çekim" }, { name: "Mezuniyet çekimi", price: 2500, deposit: 500, minutes: 45, needs_room: true, select_limit: 8, delivery_days: 7, info: "Kep ve cübbe bizden", includes: ["8 rötuşlu fotoğraf"], checklist: ["Cübbeli portre", "Aile ile"] }],
  aile: [BEBEK, AILE, { name: "Hamile çekimi", price: 6000, deposit: 1500, minutes: 120, needs_room: true, select_limit: 15, delivery_days: 15, info: "Kıyafet seçenekleri stüdyoda", includes: ["15 rötuşlu fotoğraf"], checklist: ["Tek portre", "Eş ile"] }, { name: "1 yaş pasta çekimi", price: 6500, deposit: 1500, cost: 600, minutes: 90, needs_room: true, select_limit: 15, delivery_days: 15, info: "Pasta ve dekor dahil", includes: ["15 rötuşlu fotoğraf", "Dekor ve pasta"], checklist: ["Pastadan önce portre", "Pasta anı", "Aile ile"] }],
  urun: [{ name: "Ürün çekimi, 20 ürün", price: 9000, deposit: 3000, minutes: 240, needs_room: true, delivery_days: 5, info: "Beyaz fon, ürün başına 3 kare", includes: ["60 düzenlenmiş kare", "Pazaryeri ölçülerinde teslim"], checklist: ["Ürün listesi kontrolü", "Renk kartı", "Üç açı"] }, { name: "Mekân çekimi", price: 11000, deposit: 3000, minutes: 180, delivery_days: 7, info: "Restoran, otel, ofis", includes: ["25 düzenlenmiş kare"], checklist: ["Dış cephe", "Geniş açı", "Detaylar"] }, { name: "Kurumsal portre", price: 8000, deposit: 2000, minutes: 180, delivery_days: 5, info: "Ofisinizde, 15 kişiye kadar", includes: ["Kişi başı 2 rötuşlu kare"], checklist: ["Fon kurulumu", "Tek portreler", "Ekip karesi"] }],
};
const TERMS = `1. Çekim, yukarıda yazan gün ve saatte, yazılı ekiple yapılır. Paketin içeriği ve tutarı bu sayfadaki gibidir.
2. Gün, kapora ulaşınca kesinleşir. Kapora toplam tutardan düşülür. Kalan tutar teslimden önce ödenir.
3. Müşteri çekim gününü değiştirmek isterse stüdyonun boş günlerinden biri seçilir. Müşteri vazgeçerse kapora iadesi, vazgeçme zamanına ve stüdyonun yaptığı masraflara göre belirlenir: [kendi koşulunu yaz].
4. Stüdyo elinde olmayan bir nedenle (hastalık, kaza, doğal afet) çekime gelemezse aynı nitelikte bir ekip gönderir ya da alınan tutarı iade eder.
5. Teslim süresi, müşterinin fotoğraf seçimini göndermesiyle başlar. Seçim gecikirse teslim tarihi de o kadar ileri kayar.
6. Ham dosyalar teslim edilmez. Seçilmeyen kareler teslimden [90] gün sonra silinebilir.
7. Fotoğrafların stüdyo tarafından paylaşılması bu sözleşmenin parçası değildir; ayrı izne bağlıdır.`;

async function createStudio(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim(), person = String(formData.get("person") || "").trim().slice(0, 60), kind = String(formData.get("kind") || "dugun") as Kind;
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Stüdyo adı en az 2 karakter olmalı."));
  if (!person) redirect("/kurulum?hata=" + encodeURIComponent("Çekime giden bir kişinin adını yaz."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Ağırlıklı işini seç."));
  const { data: sid, error } = await supabase.rpc("create_studio", { p_name: name, p_kind: kind });
  if (error || !sid) redirect("/kurulum?hata=" + encodeURIComponent("Stüdyo oluşturulamadı, tekrar dene."));
  await supabase.from("resources").insert([{ studio_id: sid, kind: "kisi", name: person, job: "Fotoğraf", sort: 1 }, ...(formData.get("salon") === "on" ? [{ studio_id: sid, kind: "salon", name: person === "Stüdyo" ? "Salon 1" : "Stüdyo", job: null, sort: 1 }] : [])]);
  if (formData.get("ornek") === "on") {
    await supabase.from("packages").insert(SAMPLE[kind].map((x, i) => ({ studio_id: sid, cost: 0, people: 1, needs_room: false, select_limit: 0, has_print: false, info: null, checklist: [], ...x, sort: i + 1 })));
    await supabase.rpc("update_studio", { p_id: sid, p: { name, kind, booking_enabled: true, work_start: "09:00", work_end: "20:00", work_days: [1, 2, 3, 4, 5, 6, 7], gap_min: 60, notice_hours: 24, ahead_days: 365, hold_hours: 48, extra_photo_price: 150, terms: TERMS } });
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
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <form action={createStudio}>
        <label>Stüdyo adı<input name="name" required minLength={2} maxLength={80} placeholder="Işık Fotoğraf" /></label>
        <label>Ağırlıklı işin
          <select name="kind" defaultValue="dugun">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </label>
        <label>Çekime giden kişi (kendi adın olabilir)<input name="person" required maxLength={60} autoComplete="name" /></label>
        <label className="check"><input type="checkbox" name="salon" defaultChecked /><span>Çekim yaptığım bir stüdyo salonum var</span></label>
        <label className="check"><input type="checkbox" name="ornek" defaultChecked /><span>Örnek paketleri ve örnek çekim sözleşmesini ekle. Fiyatlar örnektir, sonra kendininkileri yaz.</span></label>
        <button style={{ width: "100%" }}>Stüdyoyu oluştur</button>
      </form>
    </div>
  );
}
