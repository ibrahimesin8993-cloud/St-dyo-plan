import { headers } from "next/headers";
import { requireOffice, access } from "@/lib/school";
import { PLANS } from "@/lib/plans";
import { DAYS, hourLabel } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const HOURS = [...Array(17)].map((_, i) => i + 7); // 07:00-23:00

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { school, owner } = await requireOffice();
  const a = access(school);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online ön kayıt sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya WhatsApp durumuna ekle. Aday paketini seçip bilgilerini bırakır, panelde &quot;Yeni ön kayıtlar&quot; listesine düşer.</p>
          <CopyLink url={`${site}/k/${school.slug}`} />
          {!school.booking_enabled && <p className="err">Online ön kayıt şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{PLANS.find((p) => p.id === school.plan)?.name ?? school.plan}</b>, {new Date(school.paid_until!).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Kurs bilgileri</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="fields">
              <label>Kurs adı<input name="name" defaultValue={school.name} required minLength={2} maxLength={80} /></label>
              <label>İl / ilçe<input name="city" defaultValue={school.city ?? ""} /></label>
              <label>Telefon (kursiyerlere görünür)<input name="phone" type="tel" defaultValue={school.phone ?? ""} /></label>
              <label>Takvim başlangıcı<select name="open_from" defaultValue={school.open_from}>{HOURS.slice(0, -1).map((x) => <option key={x} value={x}>{hourLabel(x)}</option>)}</select></label>
              <label>Takvim bitişi<select name="open_to" defaultValue={school.open_to}>{HOURS.slice(1).map((x) => <option key={x} value={x}>{hourLabel(x)}</option>)}</select></label>
              <label>İlave direksiyon dersi (₺)<input type="number" name="extra_price" min={0} defaultValue={Number(school.extra_price)} /></label>
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Direksiyon dersi verilen günler</p>
            <div className="chips">
              {DAYS.map((d, i) => (
                <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={school.work_days.includes(i)} /><span>{d}</span></label>
              ))}
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={school.booking_enabled} /><span>Online ön kayıt sayfası açık</span></label>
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
