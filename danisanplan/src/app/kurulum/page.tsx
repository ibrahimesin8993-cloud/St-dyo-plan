import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PROFESSIONS } from "@/lib/clinic";

const SAMPLE: Record<string, { name: string; minutes: number; price: number }[]> = {
  diyetisyen: [
    { name: "İlk görüşme ve analiz", minutes: 60, price: 1500 },
    { name: "Kontrol görüşmesi", minutes: 30, price: 800 },
    { name: "Online görüşme", minutes: 30, price: 700 },
  ],
  psikolog: [
    { name: "Ön görüşme", minutes: 30, price: 0 },
    { name: "Bireysel terapi seansı", minutes: 50, price: 2000 },
    { name: "Online seans", minutes: 50, price: 1800 },
  ],
  fizyoterapist: [
    { name: "Değerlendirme", minutes: 60, price: 1500 },
    { name: "Fizyoterapi seansı", minutes: 45, price: 1200 },
    { name: "Manuel terapi", minutes: 45, price: 1400 },
  ],
  diger: [
    { name: "İlk görüşme", minutes: 60, price: 1000 },
    { name: "Seans", minutes: 45, price: 800 },
  ],
};

async function createClinic(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const profession = String(formData.get("profession") || "diyetisyen");
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Ofis adı en az 2 karakter olmalı."));
  if (!(profession in PROFESSIONS)) redirect("/kurulum?hata=" + encodeURIComponent("Meslek seç."));
  const { data: cid, error } = await supabase.rpc("create_clinic", { p_name: name, p_profession: profession });
  if (error || !cid) redirect("/kurulum?hata=" + encodeURIComponent("Ofis oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("services").insert(SAMPLE[profession].map((s) => ({ ...s, clinic_id: cid })));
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
      <h1>Ofisini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createClinic}>
        <label>Ofis / klinik adı<input name="name" required placeholder="Dyt. Ayşe Yılmaz Beslenme" /></label>
        <label>Meslek
          <select name="profession" defaultValue="diyetisyen">
            {Object.entries(PROFESSIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Mesleğime uygun örnek hizmetleri (süre ve ücretleriyle) ekle</span>
        </label>
        <button style={{ width: "100%" }}>Ofisi oluştur</button>
      </form>
    </div>
  );
}
