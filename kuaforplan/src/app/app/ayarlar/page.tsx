import { headers } from "next/headers";
import { requireSalon, access, KINDS } from "@/lib/salon";
import { DAYS, hhmm } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const PLANS = [
  ["tek", "Tek koltuk", "299 ₺/ay", "1 personel, sınırsız müşteri, online randevu"],
  ["salon", "Salon", "549 ₺/ay", "5 personele kadar, prim raporu, sadakat kartı"],
  ["zincir", "Büyük salon", "999 ₺/ay", "Sınırsız personel, çalışan hesapları, öncelikli destek"],
];

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { salon, owner } = await requireSalon();
  const a = access(salon);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const link = `${site}/r/${salon.slug}`;
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online randevu sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya WhatsApp durumuna ekle. Müşterilerin hizmeti ve ustayı seçip boş saatleri görür, talep gönderir; sen panelden onaylarsın.</p>
          <CopyLink url={link} />
          {!salon.booking_enabled && <p className="err">Online randevu şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{salon.plan}</b>, {new Date(salon.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Salon ve çalışma saatleri</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>Salon adı<input name="name" defaultValue={salon.name} required /></label>
              <label>Salon türü<select name="kind" defaultValue={salon.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Başlangıç saati<input type="time" name="work_start" defaultValue={hhmm(salon.work_start)} required /></label>
              <label>Bitiş saati<input type="time" name="work_end" defaultValue={hhmm(salon.work_end)} required /></label>
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Çalışma günleri</p>
            <div className="chips">
              {DAYS.map((d, i) => (
                <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={salon.work_days.includes(i)} /><span>{d}</span></label>
              ))}
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Sadakat kartı</p>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>Kaç ziyarette 1 hediye? (0 = kapalı)<input type="number" name="loyalty_every" min={0} max={50} defaultValue={salon.loyalty_every} /></label>
              <label>Hediye<input name="loyalty_reward" defaultValue={salon.loyalty_reward} placeholder="Ücretsiz fön" maxLength={80} /></label>
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={salon.booking_enabled} /><span>Online randevu sayfası açık</span></label>
            {owner && <button className="ghost">Kaydet</button>}
          </fieldset>
        </form>
      </div>
      <h2 style={{ margin: "8px 0 12px" }}>Planlar</h2>
      <div className="price">
        {PLANS.map(([k, n, p, d]) => (
          <div key={k} className={k === "salon" ? "hl" : ""}>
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
