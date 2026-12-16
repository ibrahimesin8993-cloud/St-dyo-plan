import { requireStudio, access } from "@/lib/studio";
import { renameStudio } from "../actions";
import Flash from "../Flash";

const PLANS = [
  ["baslangic", "Başlangıç", "499 ₺/ay", "Tek eğitmen, 60 üyeye kadar"],
  ["studyo", "Stüdyo", "999 ₺/ay", "5 eğitmen, sınırsız üye"],
  ["sube", "Şube", "1.999 ₺/ay", "Birden fazla şube, raporlar"],
];

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { studio, role } = await requireStudio();
  const a = access(studio);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Stüdyo</h2>
          <form action={renameStudio}>
            <label>Stüdyo adı<input name="name" defaultValue={studio.name} required disabled={role !== "owner"} /></label>
            {role === "owner" && <button className="ghost">Kaydet</button>}
          </form>
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{studio.plan}</b>, {new Date(studio.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active
                ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</>
                : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <h2 style={{ margin: "8px 0 12px" }}>Planlar</h2>
      <div className="price">
        {PLANS.map(([k, n, p, d]) => (
          <div key={k} className={k === "studyo" ? "hl" : ""}>
            <h3>{n}</h3><b>{p}</b><p className="muted">{d}</p>
            <p className="muted" style={{ fontSize: 13 }}>
              Online ödeme yakında. Şimdilik bu planı seçmek için {support ? <a href={`mailto:${support}?subject=${encodeURIComponent(n + " planı")}`}>{support}</a> : "destek ekibine"} yaz, havale/kart bağlantısı gönderelim.
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
