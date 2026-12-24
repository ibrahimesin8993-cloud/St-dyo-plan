import { requireAdmin, access } from "@/lib/office";
import { PLANS } from "@/lib/plans";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import { siteUrl } from "../parts";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { office, owner } = await requireAdmin();
  const a = access(office);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const site = await siteUrl();
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online portföy sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya kartvizitine ekle. Ziyaretçi portföyünü gezer, yer görmek için saat ister ya da ne aradığını yazar; hepsi panele düşer.</p>
          <CopyLink url={`${site}/p/${office.slug}`} />
          {!office.booking_enabled && <p className="err">Online portföy sayfası şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{PLANS.find((p) => p.id === office.plan)?.name ?? office.plan}</b>, {new Date(office.paid_until!).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Ofis bilgileri</h2>
        <form action={updateSettings} key={JSON.stringify(office)}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="fields">
              <label>Ofis adı<input name="name" defaultValue={office.name} required minLength={2} maxLength={80} /></label>
              <label>İl / ilçe<input name="city" maxLength={60} defaultValue={office.city ?? ""} /></label>
              <label>Telefon (müşterilere görünür)<input name="phone" type="tel" maxLength={30} defaultValue={office.phone ?? ""} /></label>
              <label>Yetki belgesi no<input name="license_no" maxLength={30} defaultValue={office.license_no ?? ""} /></label>
              <label>Satışta toplam hizmet bedeli (%)<input name="sale_fee_pct" type="number" min={0} max={4} step="0.01" required defaultValue={Number(office.sale_fee_pct)} /></label>
              <label>Kiralamada toplam bedel (aylık kira)<input name="rent_fee_months" type="number" min={0} max={1} step="0.01" required defaultValue={Number(office.rent_fee_months)} /></label>
            </div>
            <p className="muted">Yasal üst sınır, KDV hariç ve iki tarafın toplamı olarak: satışta %4, kiralamada bir aylık kira.</p>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={office.booking_enabled} /><span>Online portföy sayfası açık</span></label>
            {owner && <button className="ghost">Kaydet</button>}
          </fieldset>
        </form>
      </div>
      <h2 style={{ margin: "8px 0 12px" }}>Planlar</h2>
      <div className="price">
        {PLANS.map((p) => (
          <div key={p.id} className={p.id === "pro" ? "hl" : ""}>
            <h3>{p.name}</h3><b>{p.price}<span className="muted"> /ay</span></b><p className="muted">{p.text}</p>
            <p className="muted" style={{ fontSize: 13 }}>
              Online ödeme yakında. Şimdilik bu planı seçmek için {support ? <a href={`mailto:${support}?subject=${encodeURIComponent(p.name + " planı")}`}>{support}</a> : "destek ekibine"} yaz, ödeme bağlantısı gönderelim.
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
