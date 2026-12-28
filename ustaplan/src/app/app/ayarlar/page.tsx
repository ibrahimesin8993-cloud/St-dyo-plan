import { requireFirm, access, siteUrl } from "@/lib/firm";
import { PLANS } from "@/lib/plans";
import { KINDS, SHORT_DAYS, VATS } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { firm: r, owner } = await requireFirm();
  const a = access(r), support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "", site = await siteUrl();
  const num = (name: string, label: string, v: number, min: number, max: number) => <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={v} required /></label>;
  return (
    <>
      <Flash m={m} />
      <div className="box">
        <h2>Online talep sayfan</h2>
        <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına ve WhatsApp durumuna ekle. Müşteri arızayı ya da keşfi seçer, boş saatleri görür, derdini ve adresini yazıp talep gönderir.</p>
        <CopyLink url={`${site}/r/${r.slug}`} />
        {!r.booking_enabled && <p className="err">Online talep şu an kapalı.</p>}
      </div>
      <form action={updateSettings} key={JSON.stringify(r)}>
        <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="box">
            <h2>Firma bilgileri</h2>
            <div className="fields">
              <label>Firma adı<input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></label>
              <label>Ağırlıklı iş<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (müşteriye görünür)<input name="phone" type="tel" maxLength={30} defaultValue={r.phone ?? ""} /></label>
            </div>
            <label>Kısa tanıtım (online sayfada görünür)<textarea name="about" maxLength={600} defaultValue={r.about ?? ""} placeholder="Ör. 15 yıllık ustalık, faturalı ve garantili iş." /></label>
            <label>Hizmet verdiğin ilçeler, virgülle ayır (boş = her yer)<textarea name="districts" maxLength={600} defaultValue={r.districts ?? ""} placeholder="Kadıköy, Ataşehir, Üsküdar" /></label>
            <div className="fields">
              <label>Firma adresi (teklifte görünür)<input name="office" maxLength={300} defaultValue={r.office ?? ""} /></label>
              <label>Vergi dairesi / no (teklifte görünür)<input name="tax_info" maxLength={100} defaultValue={r.tax_info ?? ""} /></label>
            </div>
            <label>Ödeme bilgisi (müşterinin sayfasında ve hesap mesajında görünür)<textarea name="payment_note" maxLength={300} defaultValue={r.payment_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad)" /></label>
          </div>
          <div className="box">
            <h2>Teklif ve garanti</h2>
            <div className="fields">
              {num("quote_days", "Teklif kaç gün geçerli", r.quote_days, 1, 180)}
              {num("warranty_months", "Varsayılan işçilik garantisi (ay)", r.warranty_months, 0, 120)}
              <label>Varsayılan KDV<select name="vat" defaultValue={r.vat}>{Object.entries(VATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            </div>
            <label>Teklifin altındaki şartlar<textarea name="quote_terms" maxLength={1000} defaultValue={r.quote_terms ?? ""} placeholder="Ör. İşe başlarken %40 kapora alınır, kalanı iş tesliminde ödenir." /></label>
          </div>
          <div className="box">
            <h2>Çalışma ve online talep</h2>
            <div className="fields">
              <label>Mesai başlangıcı<input type="time" name="work_start" required defaultValue={r.work_start.slice(0, 5)} /></label>
              <label>Mesai bitişi<input type="time" name="work_end" required defaultValue={r.work_end.slice(0, 5)} /></label>
              {num("travel_min", "İki iş arası yol payı (dk)", r.travel_min, 0, 240)}
              {num("notice_hours", "Online talep en geç kaç saat önce", r.notice_hours, 0, 168)}
              {num("ahead_days", "Online en fazla kaç gün sonrası", r.ahead_days, 1, 120)}
              {num("cancel_hours", "Müşteri en geç kaç saat önce iptal eder", r.cancel_hours, 0, 168)}
            </div>
            <fieldset className="pick"><legend>Online talep alınan günler</legend>{SHORT_DAYS.map((d, i) => <label key={d}><input type="checkbox" name="work_day" value={i + 1} defaultChecked={r.work_days.includes(i + 1)} />{d}</label>)}</fieldset>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={r.booking_enabled} /><span>Online talep sayfası açık</span></label>
            <label className="check"><input type="checkbox" name="auto_confirm" defaultChecked={r.auto_confirm} /><span>Online talepleri kendiliğinden onayla</span></label>
            <p className="muted">Yol payını değiştirirsen yeni ve saati değişen işlere uygulanır.</p>
          </div>
          {owner ? <button style={{ marginBottom: 20 }}>Ayarları kaydet</button> : <p className="muted">Ayarları yalnızca firma sahibi değiştirebilir.</p>}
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
