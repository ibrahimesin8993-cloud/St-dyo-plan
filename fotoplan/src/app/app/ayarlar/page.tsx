import { requireStudio, access, siteUrl } from "@/lib/studio";
import { PLANS } from "@/lib/plans";
import { KINDS, SHORT_DAYS } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { studio: r, owner } = await requireStudio();
  const a = access(r), support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "", site = await siteUrl();
  const num = (name: string, label: string, v: number, min: number, max: number) => <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={v} required /></label>;
  return (
    <>
      <Flash m={m} />
      <div className="box">
        <h2>Online gün alma sayfan</h2>
        <p className="muted">Bu bağlantıyı Instagram profiline ve Google işletme kaydına ekle. Müşteri paketi seçer, boş günü ve saati görür, günü tutar. Kapora gelince sen kesinleştirirsin.</p>
        <CopyLink url={`${site}/r/${r.slug}`} />
        {!r.booking_enabled && <p className="err">Online gün alma şu an kapalı.</p>}
      </div>
      <form action={updateSettings} key={JSON.stringify(r)}>
        <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="box">
            <h2>Stüdyo bilgileri</h2>
            <div className="fields">
              <label>Stüdyo adı<input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></label>
              <label>Ağırlıklı iş<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (müşteriye görünür)<input name="phone" type="tel" maxLength={30} defaultValue={r.phone ?? ""} /></label>
            </div>
            <label>Kısa tanıtım (online sayfada görünür)<textarea name="about" maxLength={600} defaultValue={r.about ?? ""} placeholder="Ör. doğal ışık, sade kareler. 2015'ten beri İzmir'de." /></label>
            <label>Stüdyo adresi (stüdyo çekimlerinde müşteriye görünür)<input name="address" maxLength={300} defaultValue={r.address ?? ""} /></label>
            <label>Ödeme bilgisi (müşterinin sayfasında ve kapora mesajında görünür)<textarea name="payment_note" maxLength={300} defaultValue={r.payment_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad)" /></label>
          </div>
          <div className="box" id="sozlesme">
            <h2>Çekim sözleşmesi</h2>
            {/\[.+?\]/.test(r.terms ?? "") && <p className="note warn">Sözleşme metninde doldurulmamış [köşeli parantez] var, müşteri de böyle görüyor. Parantezlerin yerine kendi koşulunu yaz.</p>}
            <p className="muted">Müşteri kendi sayfasında okur, adını yazıp onaylar. Onayladığı metnin o günkü hali çekimle birlikte saklanır. Örnek metni bir avukata kontrol ettir.</p>
            <label>Sözleşme metni<textarea name="terms" maxLength={4000} rows={10} defaultValue={r.terms ?? ""} /></label>
          </div>
          <div className="box">
            <h2>Çalışma ve online gün alma</h2>
            <div className="fields">
              <label>İlk başlangıç saati<input type="time" name="work_start" required defaultValue={r.work_start.slice(0, 5)} /></label>
              <label>Son saat<input type="time" name="work_end" required defaultValue={r.work_end.slice(0, 5)} /></label>
              {num("gap_min", "İki çekim arası pay (dk)", r.gap_min, 0, 360)}
              {num("notice_hours", "Online en geç kaç saat önce", r.notice_hours, 0, 720)}
              {num("ahead_days", "Online en fazla kaç gün sonrası", r.ahead_days, 1, 730)}
              {num("hold_hours", "Kapora için kaç saat tutulsun", r.hold_hours, 1, 336)}
              <label>Ek fotoğraf fiyatı (₺, 0 = fazla seçilemez)<input type="number" name="extra_photo_price" min={0} step="0.01" required defaultValue={Number(r.extra_photo_price)} /></label>
            </div>
            <fieldset className="pick"><legend>Online gün verilen günler</legend>{SHORT_DAYS.map((d, i) => <label key={d}><input type="checkbox" name="work_day" value={i + 1} defaultChecked={r.work_days.includes(i + 1)} />{d}</label>)}</fieldset>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={r.booking_enabled} /><span>Online gün alma sayfası açık</span></label>
            <p className="muted">Stüdyo çekimi son saatten önce biter. Düğün ve dış çekim son saate kadar başlayabilir, daha geç bitebilir. Pay ve ek fotoğraf fiyatı yeni çekimlere uygulanır.</p>
          </div>
          {owner ? <button style={{ marginBottom: 20 }}>Ayarları kaydet</button> : <p className="muted">Ayarları yalnızca stüdyo sahibi değiştirebilir.</p>}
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
