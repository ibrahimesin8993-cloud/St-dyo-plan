import { requireShop, access, bayName, KINDS } from "@/lib/shop";
import { siteUrl } from "@/lib/site";
import { DAYS, hhmm } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const PLANS = [
  ["tek", "Tek", "399 ₺/ay", "1 kullanıcı, sınırsız araç ve iş emri, online randevu"],
  ["pro", "Pro", "749 ₺/ay", "Usta ve danışma hesapları, 6 lifte kadar, bakım hatırlatma"],
  ["zincir", "Zincir", "1.499 ₺/ay", "20 lifte kadar, birden fazla şube için öncelikli destek"],
];

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { shop, role } = await requireShop();
  const a = access(shop);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const site = await siteUrl();
  const link = `${site}/r/${shop.slug}`;
  const owner = role === "owner";
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online randevu sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya WhatsApp durumuna ekle. Müşterilerin hizmeti, günü ve boş saati seçip plakasıyla randevu talep eder, sen panelden onaylarsın.</p>
          <CopyLink url={link} />
          {!shop.booking_enabled && <p className="err">Online randevu şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{shop.plan}</b>, {new Date(shop.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>İşletme ve çalışma saatleri</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>İşletme adı<input name="name" defaultValue={shop.name} required /></label>
              <label>İşletme türü<select name="kind" defaultValue={shop.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (müşteri sayfasında görünür)<input name="phone" type="tel" defaultValue={shop.phone ?? ""} /></label>
              <label>{bayName(shop.kind)} sayısı<input type="number" name="bays" min={1} max={20} defaultValue={shop.bays} required /></label>
              <label>Başlangıç saati<input type="time" name="work_start" defaultValue={hhmm(shop.work_start)} required /></label>
              <label>Bitiş saati<input type="time" name="work_end" defaultValue={hhmm(shop.work_end)} required /></label>
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Çalışma günleri</p>
            <div className="chips">
              {DAYS.map((d, i) => (
                <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={shop.work_days.includes(i)} /><span>{d}</span></label>
              ))}
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={shop.booking_enabled} /><span>Online randevu sayfası açık</span></label>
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
