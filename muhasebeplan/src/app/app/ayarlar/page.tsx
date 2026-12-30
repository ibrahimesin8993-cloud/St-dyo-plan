import { requireOffice, access, siteUrl } from "@/lib/office";
import { PLANS } from "@/lib/plans";
import { KINDS, SHORT_DAYS } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { office: r, owner } = await requireOffice();
  const a = access(r), support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "", site = await siteUrl();
  const num = (name: string, label: string, v: number, min: number, max: number) => <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={v} required /></label>;
  return (
    <>
      <Flash m={m} />
      <form action={updateSettings} key={JSON.stringify(r)}>
        <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="box">
            <h2>Büro bilgileri</h2>
            <div className="fields">
              <label>Büro adı<input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></label>
              <label>Büro türü (menüleri belirler)<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (müvekkile görünür)<input name="phone" type="tel" maxLength={30} defaultValue={r.phone ?? ""} /></label>
            </div>
            <label>Adres<input name="address" maxLength={300} defaultValue={r.address ?? ""} /></label>
          </div>
          <div className="box">
            <h2>Ücret</h2>
            <div className="fields">
              {num("fee_day", "Aylık ücretin son ödeme günü", r.fee_day, 1, 28)}
              {num("vat_rate", "KDV oranı (%)", Number(r.vat_rate), 0, 50)}
              {num("withhold_rate", "Stopaj oranı (%)", Number(r.withhold_rate), 0, 50)}
            </div>
            <label>Ödeme bilgisi (müvekkil sayfasında ve hatırlatma mesajında görünür)<textarea name="payment_note" maxLength={300} defaultValue={r.payment_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad)" /></label>
            <p className="muted" style={{ marginBottom: 0 }}>Oranlar yeni yazılan ücretlere uygulanır. Stopaj yalnızca kartında &quot;stopaj keser&quot; işaretli müvekkilden düşülür.</p>
          </div>
          <div className="box">
            <h2>Çalışma saatleri ve online görüşme</h2>
            <div className="fields">
              <label>Başlangıç<input type="time" name="work_start" required defaultValue={r.work_start.slice(0, 5)} /></label>
              <label>Bitiş<input type="time" name="work_end" required defaultValue={r.work_end.slice(0, 5)} /></label>
              {num("meeting_min", "Görüşme süresi (dk)", r.meeting_min, 15, 180)}
              {num("notice_hours", "En geç kaç saat önce", r.notice_hours, 0, 336)}
              {num("ahead_days", "En fazla kaç gün sonrası", r.ahead_days, 1, 180)}
            </div>
            <fieldset className="pick"><legend>Çalışma günleri</legend>{SHORT_DAYS.map((d, i) => <label key={d}><input type="checkbox" name="work_day" value={i + 1} defaultChecked={r.work_days.includes(i + 1)} />{d}</label>)}</fieldset>
            <label>Görüşme konuları (her satıra bir tane)<textarea name="topics" rows={5} defaultValue={r.topics.join("\n")} /></label>
            <label>Online sayfadaki açıklama<textarea name="about" maxLength={600} defaultValue={r.about ?? ""} placeholder="Ör. görüşmeler büromuzda yapılır, kimliğinizi yanınızda getirin." /></label>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={r.booking_enabled} /><span>Online görüşme talebi açık</span></label>
            <CopyLink url={`${site}/r/${r.slug}`} />
            <p className="muted" style={{ marginBottom: 0 }}>Meslek kurallarındaki reklam yasağı bu sayfa için de geçerlidir: açıklamaya fiyat, övgü ya da müvekkil adı yazma.</p>
          </div>
          {owner ? <button style={{ marginBottom: 20 }}>Ayarları kaydet</button> : <p className="muted">Ayarları yalnızca büro sahibi değiştirebilir.</p>}
        </fieldset>
      </form>
      <h2 style={{ margin: "8px 0 4px", fontSize: 24 }}>Planlar</h2>
      <p className="muted">{a.paid ? <>Aktif plan: <b>{PLANS.find((p) => p.id === r.plan)?.name ?? r.plan}</b>, {new Date(r.paid_until!).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })} tarihine kadar ödendi.</> : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : "Deneme süren doldu."}</p>
      <div className="price">
        {PLANS.map((p) => (
          <div key={p.id} className={p.id === "pro" ? "hl" : ""}>
            <h3>{p.name}</h3><b>{p.price}<span className="muted"> /ay</span></b><p className="muted">{p.text}</p>
            <p className="muted" style={{ fontSize: 13 }}>Online ödeme yakında. Bu planı seçmek için {support ? <a href={`mailto:${support}?subject=${encodeURIComponent(p.name + " planı")}`}>{support}</a> : "destek ekibine"} yaz, ödeme bağlantısı gönderelim.</p>
          </div>
        ))}
      </div>
    </>
  );
}
