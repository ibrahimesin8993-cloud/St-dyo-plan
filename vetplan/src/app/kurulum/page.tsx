import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/clinic";

type S = { name: string; minutes: number; price: number; lane: "hekim" | "kuafor"; vaccine_days?: number };
const VET: S[] = [
  { name: "Genel muayene", minutes: 30, price: 900, lane: "hekim" },
  { name: "Karma aşı", minutes: 20, price: 1100, lane: "hekim", vaccine_days: 365 },
  { name: "Kuduz aşısı", minutes: 15, price: 750, lane: "hekim", vaccine_days: 365 },
  { name: "İç-dış parazit uygulaması", minutes: 15, price: 600, lane: "hekim", vaccine_days: 90 },
  { name: "Mikroçip takılması", minutes: 15, price: 700, lane: "hekim" },
  { name: "Kısırlaştırma (kedi)", minutes: 120, price: 4500, lane: "hekim" },
];
const GROOM: S[] = [
  { name: "Kedi tıraşı", minutes: 60, price: 1000, lane: "kuafor" },
  { name: "Köpek banyo + tıraş (küçük ırk)", minutes: 90, price: 1300, lane: "kuafor" },
  { name: "Köpek banyo + tıraş (büyük ırk)", minutes: 120, price: 1900, lane: "kuafor" },
  { name: "Tırnak kesimi", minutes: 15, price: 300, lane: "kuafor" },
];
const SAMPLE: Record<string, S[]> = { veteriner: VET, pet_kuafor: GROOM, karma: [...VET, ...GROOM] };

async function createClinic(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "veteriner");
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Klinik adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("İşletme türünü seç."));
  const { data: cid, error } = await supabase.rpc("create_clinic", { p_name: name, p_kind: kind });
  if (error || !cid) redirect("/kurulum?hata=" + encodeURIComponent("Klinik oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("services").insert(SAMPLE[kind].map((s) => ({ ...s, clinic_id: cid })));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("clinic_users").select("clinic_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Kliniğini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createClinic}>
        <label>Klinik / işletme adı<input name="name" required placeholder="Pati Veteriner Kliniği" /></label>
        <label>İşletme türü
          <select name="kind" defaultValue="veteriner">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Örnek hizmetleri ekle (muayene, aşılar, kuaför; süre ve ücretleriyle, sonra değiştirebilirsin)</span>
        </label>
        <button style={{ width: "100%" }}>Kliniği oluştur</button>
      </form>
    </div>
  );
}
