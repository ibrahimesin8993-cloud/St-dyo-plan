import { headers } from "next/headers";
import { requireClinic, access, KINDS } from "@/lib/clinic";
import { DAYS, hhmm } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const PLANS = [
  ["tek", "Muayenehane", "449 ₺/ay", "1 hekim, sınırsız hayvan kaydı, aşı takvimi, online randevu"],
  ["klinik", "Klinik", "849 ₺/ay", "3 kullanıcıya kadar, hekim + kuaför takvimi, resepsiyon hesabı"],
  ["hastane", "Hastane", "1.499 ₺/ay", "10 kullanıcıya kadar, çoklu hekim, öncelikli destek"],
];

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { clinic, role } = await requireClinic();
  const a = access(clinic);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const link = `${site}/r/${clinic.slug}`;
  const owner = role === "owner";
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online randevu sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya WhatsApp durumuna ekle. Hayvan sahipleri boş saatleri görüp hayvanları için talep gönderir, sen panelden onaylarsın.</p>
          <CopyLink url={link} />
          {!clinic.booking_enabled && <p className="err">Online randevu şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{clinic.plan}</b>, {new Date(clinic.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Klinik ve çalışma saatleri</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>Klinik adı<input name="name" defaultValue={clinic.name} required /></label>
              <label>İşletme türü<select name="kind" defaultValue={clinic.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (randevu sayfasında görünür)<input name="phone" type="tel" defaultValue={clinic.phone ?? ""} /></label>
              <label>Başlangıç saati<input type="time" name="work_start" defaultValue={hhmm(clinic.work_start)} required /></label>
              <label>Bitiş saati<input type="time" name="work_end" defaultValue={hhmm(clinic.work_end)} required /></label>
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Çalışma günleri</p>
            <div className="chips">
              {DAYS.map((d, i) => (
                <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={clinic.work_days.includes(i)} /><span>{d}</span></label>
              ))}
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={clinic.booking_enabled} /><span>Online randevu sayfası açık</span></label>
            {owner && <button className="ghost">Kaydet</button>}
          </fieldset>
        </form>
      </div>
      <h2 style={{ margin: "8px 0 12px" }}>Planlar</h2>
      <div className="price">
        {PLANS.map(([k, n, p, d]) => (
          <div key={k} className={k === "klinik" ? "hl" : ""}>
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
