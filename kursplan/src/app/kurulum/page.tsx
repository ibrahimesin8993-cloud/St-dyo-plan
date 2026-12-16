import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/center";

type Sample = { name: string; subject: string; days: number[]; start_time: string; end_time: string; capacity: number; monthly_fee: number };

const SAMPLE: Record<string, Sample[]> = {
  kurs: [
    { name: "8. sınıf LGS Matematik", subject: "Matematik", days: [1, 3], start_time: "17:00", end_time: "18:30", capacity: 12, monthly_fee: 2500 },
    { name: "8. sınıf LGS Fen", subject: "Fen Bilimleri", days: [2, 4], start_time: "17:00", end_time: "18:30", capacity: 12, monthly_fee: 2500 },
    { name: "12. sınıf TYT Hafta sonu", subject: "TYT", days: [5], start_time: "10:00", end_time: "13:00", capacity: 15, monthly_fee: 3500 },
  ],
  etut: [
    { name: "İlkokul etüt (1-4)", subject: "Ödev ve etüt", days: [0, 1, 2, 3, 4], start_time: "13:00", end_time: "17:00", capacity: 15, monthly_fee: 4000 },
    { name: "Ortaokul etüt (5-8)", subject: "Ödev ve etüt", days: [0, 1, 2, 3, 4], start_time: "15:00", end_time: "18:00", capacity: 15, monthly_fee: 4500 },
  ],
  dil: [
    { name: "İngilizce A1 Akşam", subject: "İngilizce", days: [0, 2], start_time: "19:00", end_time: "21:00", capacity: 10, monthly_fee: 3000 },
    { name: "İngilizce B1 Hafta sonu", subject: "İngilizce", days: [5], start_time: "10:00", end_time: "13:00", capacity: 10, monthly_fee: 3000 },
    { name: "Çocuklar için İngilizce", subject: "İngilizce", days: [6], start_time: "11:00", end_time: "12:30", capacity: 8, monthly_fee: 2200 },
  ],
  muzik: [
    { name: "Gitar başlangıç", subject: "Gitar", days: [1], start_time: "18:00", end_time: "19:00", capacity: 6, monthly_fee: 1800 },
    { name: "Piyano birebir", subject: "Piyano", days: [3], start_time: "17:00", end_time: "17:45", capacity: 1, monthly_fee: 3000 },
    { name: "Çocuk resim atölyesi", subject: "Resim", days: [5], start_time: "11:00", end_time: "12:30", capacity: 10, monthly_fee: 1500 },
  ],
  ozel_ders: [
    { name: "Birebir Matematik", subject: "Matematik", days: [1, 3], start_time: "18:00", end_time: "19:00", capacity: 1, monthly_fee: 4000 },
    { name: "Küçük grup (3 kişi)", subject: "Matematik", days: [5], start_time: "10:00", end_time: "12:00", capacity: 3, monthly_fee: 2500 },
  ],
  diger: [
    { name: "Hafta içi grup", subject: "", days: [1, 3], start_time: "18:00", end_time: "19:30", capacity: 10, monthly_fee: 1500 },
  ],
};

async function createCenter(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "kurs");
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Kurum adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Kurum türünü seç."));
  const { data: cid, error } = await supabase.rpc("create_center", { p_name: name, p_kind: kind });
  if (error || !cid) redirect("/kurulum?hata=" + encodeURIComponent("Kurum oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    await supabase.from("groups").insert(SAMPLE[kind].map((g) => ({ ...g, subject: g.subject || null, center_id: cid })));
  }
  redirect("/app");
}

export default async function Kurulum({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase.from("center_users").select("center_id").eq("user_id", user.id).limit(1);
    if (data && data.length) redirect("/app");
  }
  return (
    <div className="auth">
      <h1>Kurumunu oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createCenter}>
        <label>Kurum adı<input name="name" required placeholder="Başarı Kurs Merkezi" /></label>
        <label>Tür
          <select name="kind" defaultValue="kurs">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Kurum türüme uygun örnek grupları (gün, saat ve ücretleriyle) ekle</span>
        </label>
        <button style={{ width: "100%" }}>Kurumu oluştur</button>
      </form>
    </div>
  );
}
