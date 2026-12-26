import { requireInn, access, siteUrl } from "@/lib/inn";
import { PLANS } from "@/lib/plans";
import { KINDS } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { inn: r, owner } = await requireInn();
  const a = access(r), support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "", site = await siteUrl();
  const num = (name: string, label: string, v: number, min: number, max: number) => <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={v} required /></label>;
  return (
    <>
      <Flash m={m} />
      <div className="box">
        <h2>Online rezervasyon sayfan</h2>
        <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına ve WhatsApp durumuna ekle. Misafir tarihini yazar, boş oda türlerini toplam fiyatıyla görür ve komisyonsuz rezervasyon yapar.</p>
        <CopyLink url={`${site}/r/${r.slug}`} />
        {!r.booking_enabled && <p className="err">Online rezervasyon şu an kapalı.</p>}
      </div>
      <form action={updateSettings} key={JSON.stringify(r)}>
        <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="box">
            <h2>Tesis bilgileri</h2>
            <div className="fields">
              <label>Tesis adı<input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></label>
              <label>Tür<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (misafire görünür)<input name="phone" type="tel" maxLength={30} defaultValue={r.phone ?? ""} /></label>
              <label>Adres (misafire görünür)<input name="address" maxLength={300} defaultValue={r.address ?? ""} /></label>
              <label>Giriş saati<input type="time" name="check_in_time" required defaultValue={r.check_in_time.slice(0, 5)} /></label>
              <label>Çıkış saati<input type="time" name="check_out_time" required defaultValue={r.check_out_time.slice(0, 5)} /></label>
            </div>
            <label>Kısa tanıtım (online sayfada görünür)<textarea name="about" maxLength={600} defaultValue={r.about ?? ""} placeholder="Ör. Denize 200 metre, bahçeli. Serpme kahvaltı fiyata dahil. Evcil hayvan kabul edilir." /></label>
            <label>Varış bilgisi (yalnızca onaylı rezervasyonun sayfasında görünür)<textarea name="arrival_note" maxLength={600} defaultValue={r.arrival_note ?? ""} placeholder="Yol tarifi, otopark, kapı kodu, Wi-Fi şifresi" /></label>
          </div>
          <div className="box">
            <h2>Rezervasyon ve kapora</h2>
            <div className="fields">
              {num("min_nights", "En az kaç gece", r.min_nights, 1, 30)}
              {num("ahead_days", "Online en fazla kaç gün sonrası", r.ahead_days, 7, 540)}
              {num("deposit_pct", "Kapora, toplamın yüzde kaçı (0 = isteme)", r.deposit_pct, 0, 100)}
              {num("hold_hours", "Kapora beklerken oda kaç saat tutulsun", r.hold_hours, 1, 168)}
              {num("cancel_days", "Misafir girişten en geç kaç gün önce iptal eder", r.cancel_days, 0, 60)}
            </div>
            <label>Ödeme bilgisi (misafirin sayfasında ve WhatsApp mesajında görünür)<textarea name="deposit_note" maxLength={300} defaultValue={r.deposit_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad). Açıklamaya adınızı ve giriş tarihini yazın." /></label>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={r.booking_enabled} /><span>Online rezervasyon sayfası açık</span></label>
            <label className="check"><input type="checkbox" name="auto_confirm" defaultChecked={r.auto_confirm} /><span>Kapora istemiyorsam online rezervasyonları kendiliğinden onayla</span></label>
          </div>
          <div className="box">
            <h2>Kimlik bilgileri</h2>
            <div className="fields">{num("id_keep_days", "Kimlik no çıkıştan kaç gün sonra silinsin", r.id_keep_days, 1, 1825)}</div>
            <p className="muted">Süresi dolan kimlik ve pasaport numaraları, sonraki çıkış işleminde kendiliğinden silinir. Yasal kaydın KBS&apos;deki bildirimindir; konaklama belgesi ve kayıt defteri saklama süren için mali müşavirine ya da avukatına danış.</p>
          </div>
          {owner ? <button style={{ marginBottom: 20 }}>Ayarları kaydet</button> : <p className="muted">Ayarları yalnızca işletme sahibi değiştirebilir.</p>}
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
