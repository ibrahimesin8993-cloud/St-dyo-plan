import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type DB = Awaited<ReturnType<typeof createClient>>;

/** Eşleştirmenin nasıl çalıştığını göstermek için örnek kayıtlar. Online sayfada yayınlanmaz. */
async function addSamples(supabase: DB, office_id: string, city: string) {
  const { data: u } = await supabase.from("office_users").select("agent_id").eq("office_id", office_id).limit(1).maybeSingle();
  const base = { office_id, agent_id: u?.agent_id ?? null };
  const place = { city: city.split("/")[0].trim() || "İstanbul", district: "Örnek İlçe", online: false };
  await supabase.from("listings").insert([
    { ...base, ...place, kind: "satilik", type: "daire", title: "Örnek: Merkezde 2+1 daire", neighborhood: "Merkez", rooms: "2+1", m2: 95, price: 5200000 },
    { ...base, ...place, kind: "kiralik", type: "daire", title: "Örnek: Kiralık 1+1", neighborhood: "Merkez", rooms: "1+1", m2: 55, price: 28000 },
  ]);
  const { data: c } = await supabase.from("customers").insert({ ...base, name: "Örnek Müşteri" }).select("id").single();
  if (c) await supabase.from("demands").insert({ office_id, customer_id: c.id, kind: "satilik", type: "daire", areas: ["Merkez"], rooms: ["2+1", "3+1"], max_price: 5000000, min_m2: 85 });
}

async function createOffice(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const fail = (m: string): never => redirect("/kurulum?hata=" + encodeURIComponent(m));
  const supabase = await createClient();
  if (g("name").length < 2 || g("agent").length < 2) fail("Ofis adı ve adın en az 2 karakter olmalı.");
  const { data: id, error } = await supabase.rpc("create_office", { p_name: g("name"), p_city: g("city"), p_phone: g("phone"), p_license: g("license"), p_agent: g("agent") });
  if (error || !id) fail("Ofis oluşturulamadı, tekrar dene.");
  if (f.get("ornek") === "on") await addSamples(supabase, id, g("city"));
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("office_users").select("office_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Ofisini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createOffice}>
        <label>Ofis adı<input name="name" required minLength={2} maxLength={80} placeholder="Moda Emlak" /></label>
        <label>Adın soyadın<input name="agent" required minLength={2} maxLength={80} autoComplete="name" /></label>
        <label>İl / ilçe<input name="city" maxLength={60} placeholder="İstanbul / Kadıköy" /></label>
        <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" /></label>
        <label>Yetki belgesi no<input name="license" maxLength={30} placeholder="Şimdi yanında yoksa sonra eklersin" /></label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>İki örnek portföy ve bir örnek müşteri ekle. Eşleştirmeyi hemen görürsün, sonra silersin; internette yayınlanmaz.</span>
        </label>
        <button style={{ width: "100%" }}>Ofisi oluştur</button>
      </form>
    </div>
  );
}
