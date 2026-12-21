import { headers } from "next/headers";
import { requireVenue, access, KINDS } from "@/lib/venue";
import { DAYS } from "@/lib/util";
import { updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

const PLANS = [
  ["tek", "Tek saha", "349 ₺/ay", "1 saha veya kort, online rezervasyon, abonman, kapora takibi"],
  ["pro", "Pro", "649 ₺/ay", "4 sahaya kadar, personel hesabı, raporlar"],
  ["tesis", "Tesis", "1.199 ₺/ay", "Sınırsız saha ve kort, birden çok spor dalı"],
];
const HOURS = [...Array(25)].map((_, i) => i);

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { venue, owner } = await requireVenue();
  const a = access(venue);
  const support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "";
  const h = await headers();
  const site = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const link = `${site}/r/${venue.slug}`;
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online rezervasyon sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına veya WhatsApp durumuna ekle. Oyuncular sahaların boş saatlerini görüp talep gönderir; kaporayı alınca panelden onaylarsın.</p>
          <CopyLink url={link} />
          {!venue.booking_enabled && <p className="err">Online rezervasyon şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Abonelik</h2>
          <p>
            {a.paid
              ? <>Aktif plan: <b>{venue.plan}</b>, {new Date(venue.paid_until!).toLocaleDateString("tr-TR")} tarihine kadar ödendi.</>
              : a.active ? <>Ücretsiz deneme: <b>{a.trialLeft} gün</b> kaldı.</> : <>Deneme süren doldu.</>}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>Tesis, çalışma saatleri ve kapora</h2>
        <form action={updateSettings}>
          <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
              <label>Tesis adı<input name="name" defaultValue={venue.name} required /></label>
              <label>Tesis türü<select name="kind" defaultValue={venue.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Açılış saati<select name="open_from" defaultValue={venue.open_from}>{HOURS.slice(0, 24).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}</select></label>
              <label>Kapanış saati<select name="open_to" defaultValue={venue.open_to}>{HOURS.slice(1).map((h) => <option key={h} value={h}>{h === 24 ? "24:00 (gece yarısı)" : String(h).padStart(2, "0") + ":00"}</option>)}</select></label>
              <label>Online kapora (₺)<input type="number" name="deposit" min={0} defaultValue={Number(venue.deposit)} /></label>
            </div>
            <label>Kapora ödeme bilgisi (online sayfada ve WhatsApp mesajında görünür)
              <textarea name="deposit_note" maxLength={300} defaultValue={venue.deposit_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad). Açıklamaya tarih ve saati yazın." style={{ minHeight: 70 }} />
            </label>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Açık günler</p>
            <div className="chips">
              {DAYS.map((d, i) => (
                <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={venue.open_days.includes(i)} /><span>{d}</span></label>
              ))}
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={venue.booking_enabled} /><span>Online rezervasyon sayfası açık</span></label>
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
