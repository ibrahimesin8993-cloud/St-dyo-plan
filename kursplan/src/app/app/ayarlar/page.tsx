import { headers } from "next/headers";
import { requireCenter, access, KINDS } from "@/lib/center";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const PLANS = [
  ["tek", "Özel ders", "249 ₺/ay", "Tek öğretmen, 30 öğrenciye kadar"],
  ["pro", "Kurs", "599 ₺/ay", "200 öğrenciye kadar, ön kayıt sayfası, 3 kullanıcı"],
  ["kurum", "Kurum", "1.199 ₺/ay", "Sınırsız öğrenci ve kullanıcı, birden çok şube (yakında)"],
];

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { center, role } = await requireCenter();
  const a = access(center);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const link = `${site}/k/${center.slug}`;
  const owner = role === "owner";
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online ön kayıt sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya veli WhatsApp gruplarına ekle. Veliler açık grupları, gün-saatleri, ücreti ve boş kontenjanı görüp ön kayıt bırakır; sen panelden onaylarsın.</p>
          <CopyLink url={link} />
          {!center.booking_enabled && <p className="err">Ön kayıt sayfası şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{center.plan}</b>, {new Date(center.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Kurum bilgileri</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>Kurum adı<input name="name" defaultValue={center.name} required /></label>
              <label>Tür<select name="kind" defaultValue={center.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>İletişim telefonu<input name="phone" type="tel" defaultValue={center.phone ?? ""} placeholder="0212 ..." /></label>
              <label>Şehir / ilçe<input name="city" defaultValue={center.city ?? ""} placeholder="Kadıköy, İstanbul" /></label>
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={center.booking_enabled} /><span>Online ön kayıt sayfası açık</span></label>
            {owner && <button className="ghost">Kaydet</button>}
          </fieldset>
        </form>
      </div>
      <h2 style={{ margin: "8px 0 12px" }}>Planlar</h2>
      <div className="price">
        {PLANS.map(([k, n, p, d]) => (
          <div key={k} className={k === "pro" ? "hl" : ""}>
            <h3>{n}</h3><b>{p}</b><p className="muted">{d}</p>
            <p className="muted" style={{ fontSize: 13 }}>
              Online ödeme yakında. Şimdilik bu planı seçmek için {support ? <a href={`mailto:${support}?subject=${encodeURIComponent(n + " planı")}`}>{support}</a> : "destek ekibine"} yaz, ödeme bağlantısı gönderelim.
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
