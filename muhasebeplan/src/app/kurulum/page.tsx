import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, hasTax, type Kind } from "@/lib/util";
import Logo from "../Logo";

/** GİB 2027 vergi takvimine göre. last_offset: Aralık'ta biten dönemin farklı ayı. */
const D = (name: string, period: string, due_day: number, due_offset: number, who = "hepsi", suggest = false, last_offset: number | null = null) => ({ name, period, due_day, due_offset, who, suggest, last_offset });
const DUTIES = [
  D("KDV 1", "aylik", 28, 1, "hepsi", true),
  D("Muhtasar ve prim hizmet", "aylik", 26, 1, "hepsi", true),
  D("Geçici vergi", "uc_aylik", 17, 2, "hepsi", true),
  D("Kurumlar vergisi", "yillik", 30, 4, "tuzel"),
  D("Yıllık gelir vergisi", "yillik", 31, 3, "gercek"),
  D("KDV 2 (tevkifat)", "aylik", 25, 1),
  D("KDV 1, üç aylık", "uc_aylik", 28, 1),
  D("Muhtasar, üç aylık", "uc_aylik", 26, 1),
  D("e-Defter beratı (şirket)", "aylik", 14, 4, "tuzel", false, 5),
  D("e-Defter beratı (şahıs)", "aylik", 10, 4, "gercek", false, 4),
];
const TOPICS: Record<Kind, string[]> = {
  mm: ["Şirket kuruluşu", "Defter ve beyanname", "Bordro ve SGK", "Vergi danışmanlığı", "Mevcut müvekkil görüşmesi"],
  avukat: ["İş hukuku", "Aile hukuku", "Alacak ve icra", "Gayrimenkul ve kira", "Diğer", "Mevcut müvekkil görüşmesi"],
  karma: ["Muhasebe ve vergi", "Hukuki danışma", "Şirket kuruluşu", "Mevcut müvekkil görüşmesi"],
};

async function createOffice(f: FormData) {
  "use server";
  const supabase = await createClient(), name = String(f.get("name") || "").trim(), person = String(f.get("person") || "").trim(), kind = String(f.get("kind") || "mm") as Kind;
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Büro adı en az 2 karakter olmalı."));
  if (!person) redirect("/kurulum?hata=" + encodeURIComponent("Adını yaz."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Büro türünü seç."));
  const { data: id, error } = await supabase.rpc("create_office", { p_name: name, p_kind: kind, p_person: person });
  if (error || !id) redirect("/kurulum?hata=" + encodeURIComponent("Büro oluşturulamadı, tekrar dene."));
  // Sonradan "ikisi birden" seçilirse de hazır olsun diye türler her büroya eklenir
  await supabase.from("duty_types").insert(DUTIES.map((d, i) => ({ ...d, office_id: id, sort: i + 1 })));
  const { data: o } = await supabase.from("offices").select("*").eq("id", id).single();
  if (o) await supabase.rpc("update_office", { p_id: id, p: { ...o, topics: TOPICS[kind] } });
  redirect("/app?m=" + encodeURIComponent(hasTax(kind) ? "Büron hazır. Beyanname türleri 2027 vergi takvimine göre eklendi." : "Büron hazır. İlk müvekkilini ekleyip dosyasını açabilirsin."));
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const { hata } = await searchParams, supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/giris");
  const { data: link } = await supabase.from("office_users").select("office_id").eq("user_id", user.id).maybeSingle();
  if (link) redirect("/app");
  return (
    <div className="auth" style={{ maxWidth: 520 }}>
      <Logo dark />
      <h1 style={{ marginTop: 16 }}>Büronu kur</h1>
      <p className="muted">Türü sonra Ayarlar&apos;dan değiştirebilirsin.</p>
      {hata && <p className="err" role="alert">{hata}</p>}
      <form action={createOffice}>
        <label>Büro adı<input name="name" required minLength={2} maxLength={80} placeholder="Ör. Demir Mali Müşavirlik" /></label>
        <label>Adın soyadın<input name="person" required maxLength={60} autoComplete="name" /></label>
        <fieldset className="pick"><legend>Ne iş yapıyorsunuz?</legend>{Object.entries(KINDS).map(([k, v], i) => <label key={k}><input type="radio" name="kind" value={k} defaultChecked={i === 0} />{v}</label>)}</fieldset>
        <button style={{ width: "100%" }}>Büroyu oluştur</button>
      </form>
      <p className="muted">Bir büroya davet edildiysen önce davet bağlantısını aç.</p>
    </div>
  );
}
