import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS } from "@/lib/center";

// Örnek hizmetler: room = kurulumda yazılan odalardan kaçıncısı (0'dan). Paket = önerilen seans sayısı ve fiyatı.
type Sample = { name: string; minutes: number; price: number; room: number; package_sessions?: number; package_price?: number };
const SAMPLE: Record<string, Sample[]> = {
  guzellik: [
    { name: "Lazer epilasyon · tüm bacak", minutes: 60, price: 1500, room: 0, package_sessions: 8, package_price: 10000 },
    { name: "Lazer epilasyon · koltuk altı", minutes: 20, price: 500, room: 0, package_sessions: 8, package_price: 3200 },
    { name: "Klasik cilt bakımı", minutes: 60, price: 1200, room: 1, package_sessions: 4, package_price: 4200 },
    { name: "Bölgesel incelme (G5)", minutes: 30, price: 600, room: 1, package_sessions: 10, package_price: 5000 },
    { name: "Kaş alma ve şekillendirme", minutes: 20, price: 300, room: 1 },
  ],
  lazer: [
    { name: "Tüm vücut lazer", minutes: 90, price: 2500, room: 0, package_sessions: 8, package_price: 16000 },
    { name: "Tüm bacak", minutes: 60, price: 1500, room: 0, package_sessions: 8, package_price: 10000 },
    { name: "Koltuk altı", minutes: 20, price: 500, room: 0, package_sessions: 8, package_price: 3200 },
    { name: "Yüz bölgesi", minutes: 20, price: 600, room: 0, package_sessions: 6, package_price: 3000 },
    { name: "Ön görüşme ve test atışı", minutes: 20, price: 0, room: 0 },
  ],
  cilt: [
    { name: "Klasik cilt bakımı", minutes: 60, price: 1200, room: 0, package_sessions: 4, package_price: 4200 },
    { name: "Hydrafacial", minutes: 45, price: 2000, room: 0, package_sessions: 4, package_price: 7000 },
    { name: "Kimyasal peeling", minutes: 30, price: 1500, room: 0, package_sessions: 3, package_price: 4000 },
    { name: "Dermapen", minutes: 45, price: 2000, room: 0, package_sessions: 3, package_price: 5400 },
  ],
  diger: [
    { name: "Kirpik lifting", minutes: 60, price: 900, room: 0 },
    { name: "Protez tırnak", minutes: 90, price: 1000, room: 0 },
    { name: "Bakım seansı", minutes: 45, price: 800, room: 0, package_sessions: 5, package_price: 3500 },
  ],
};
const ROOMS: Record<string, string> = {
  guzellik: "Lazer odası\nBakım odası",
  lazer: "Lazer cihazı 1",
  cilt: "Cilt bakım odası",
  diger: "Uygulama masası",
};

async function createCenter(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const name = String(formData.get("name") || "").trim();
  const kind = String(formData.get("kind") || "guzellik");
  const rooms = String(formData.get("rooms") || "").split("\n").map((r) => r.trim()).filter(Boolean).slice(0, 20);
  if (name.length < 2) redirect("/kurulum?hata=" + encodeURIComponent("Merkez adı en az 2 karakter olmalı."));
  if (!(kind in KINDS)) redirect("/kurulum?hata=" + encodeURIComponent("Merkez türünü seç."));
  const { data: cid, error } = await supabase.rpc("create_center", { p_name: name, p_kind: kind, p_rooms: rooms });
  if (error || !cid) redirect("/kurulum?hata=" + encodeURIComponent("Merkez oluşturulamadı, tekrar dene."));
  if (formData.get("ornek") === "on") {
    const { data: rs } = await supabase.from("rooms").select("id").eq("center_id", cid).order("created_at");
    const ids = (rs ?? []).map((r) => r.id);
    await supabase.from("services").insert(
      SAMPLE[kind].map(({ room, ...s }) => ({ ...s, center_id: cid, room_id: ids[Math.min(room, ids.length - 1)] ?? null })),
    );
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
      <h1>Merkezini oluştur</h1>
      <p className="muted">14 günlük ücretsiz denemen başlıyor.</p>
      {sp.hata && <p className="err">{sp.hata}</p>}
      <form action={createCenter}>
        <label>Merkez / salon adı<input name="name" required placeholder="Işıltı Güzellik Merkezi" /></label>
        <label>Merkez türü
          <select name="kind" defaultValue="guzellik">
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Odalar / cihazlar (her satıra bir tane)
          <textarea name="rooms" defaultValue={ROOMS.guzellik} style={{ minHeight: 80 }} />
        </label>
        <p className="muted" style={{ marginTop: -6 }}>Aynı odada veya aynı lazer cihazında aynı saate iki randevu verilmez. Sonradan değiştirebilirsin.</p>
        <label className="check">
          <input type="checkbox" name="ornek" defaultChecked />
          <span>Merkez türüme uygun örnek hizmetleri ve seans paketlerini ekle</span>
        </label>
        <button style={{ width: "100%" }}>Merkezi oluştur</button>
      </form>
    </div>
  );
}
