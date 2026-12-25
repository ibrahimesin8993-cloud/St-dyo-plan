import { requireRestaurant, access, siteUrl } from "@/lib/rest";
import { PLANS } from "@/lib/plans";
import { DAYS, KINDS, clock, fdate, serviceToday } from "@/lib/util";
import { addClosure, deleteClosure, updateSettings } from "../actions";
import Flash from "../Flash";
import CopyLink from "./CopyLink";

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, rest: r, owner } = await requireRestaurant();
  const a = access(r), support = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "", t = serviceToday(r.open_to);
  const [{ data: cls }, site] = await Promise.all([supabase.from("closures").select("*").gte("day", t).order("day"), siteUrl()]);
  const num = (name: string, label: string, v: number | null, min: number, max: number, ph?: string) => <label>{label}<input type="number" name={name} min={min} max={max} defaultValue={v ?? ""} required={!ph} placeholder={ph} /></label>;
  return (
    <>
      <Flash m={m} />
      <div className="grid2">
        <div className="box">
          <h2>Online rezervasyon sayfan</h2>
          <p className="muted">Bu bağlantıyı Instagram profiline, Google işletme kaydına ve WhatsApp durumuna ekle. Misafir kişi sayısını, günü ve boş saati seçer; uygun masa kendiliğinden ayrılır.</p>
          <CopyLink url={`${site}/r/${r.slug}`} />
          {!r.booking_enabled && <p className="err">Online rezervasyon şu an kapalı.</p>}
        </div>
        <div className="box">
          <h2>Kapalı günler</h2>
          <p className="muted">Özel davet, tadilat ya da bayram: o gün internetten rezervasyon alınmaz.</p>
          <form action={addClosure} className="grid" key={(cls ?? []).length}>
            <label>Gün<input type="date" name="day" min={t} required /></label><label>Neden<input name="reason" maxLength={100} placeholder="Ör. düğün" /></label><button className="ghost">Kapat</button>
          </form>
          <ul className="list">{(cls ?? []).map((c) => <li key={c.id}><span>{fdate(c.day, true)}{c.reason && ` · ${c.reason}`}</span><form action={deleteClosure}><input type="hidden" name="id" value={c.id} /><button className="link">Yeniden aç</button></form></li>)}</ul>
        </div>
      </div>
      <form action={updateSettings} key={JSON.stringify(r)}>
        <fieldset disabled={!owner} style={{ border: 0, padding: 0, margin: 0 }}>
          <div className="box">
            <h2>İşletme ve çalışma saatleri</h2>
            <div className="fields">
              <label>İşletme adı<input name="name" defaultValue={r.name} required minLength={2} maxLength={80} /></label>
              <label>Tür<select name="kind" defaultValue={r.kind}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Telefon (misafire görünür)<input name="phone" type="tel" maxLength={30} defaultValue={r.phone ?? ""} /></label>
              <label>Adres (misafire görünür)<input name="address" maxLength={300} defaultValue={r.address ?? ""} /></label>
              <label>Açılış<select name="open_from" defaultValue={r.open_from}>{[...Array(24)].map((_, h) => <option key={h} value={h}>{clock(h * 60)}</option>)}</select></label>
              <label>Kapanış<select name="open_to" defaultValue={r.open_to}>{[...Array(29)].map((_, i) => i + 1).map((h) => <option key={h} value={h}>{clock(h * 60)}{h === 24 ? " (gece yarısı)" : h > 24 ? " (ertesi gün)" : ""}</option>)}</select></label>
            </div>
            <p className="muted" style={{ margin: "8px 0 4px" }}>Açık günler</p>
            <div className="chips">{DAYS.map((d, i) => <label key={d} className="check" style={{ margin: 0 }}><input type="checkbox" name="days" value={i} defaultChecked={r.open_days.includes(i)} /><span>{d}</span></label>)}</div>
          </div>
          <div className="box">
            <h2>Rezervasyon kuralları</h2>
            <div className="fields">
              {num("stay_minutes", "Bir masa kaç dakika ayrılsın", r.stay_minutes, 30, 480)}
              {num("grace_minutes", "Geç kalma payı (dk)", r.grace_minutes, 0, 120)}
              {num("max_party", "Online en fazla kişi", r.max_party, 1, 60)}
              {num("pace", "Yarım saatte en fazla kişi (mutfak)", r.pace, 1, 1000, "Sınırsız")}
              {num("last_before", "Son rezervasyon, kapanıştan kaç dk önce", r.last_before, 0, 300)}
              {num("cancel_hours", "Misafir en geç kaç saat kala iptal eder", r.cancel_hours, 0, 72)}
              {num("noshow_limit", "Kaç kez gelmeyen onaya düşsün", r.noshow_limit, 1, 20)}
            </div>
            <label className="check"><input type="checkbox" name="booking" defaultChecked={r.booking_enabled} /><span>Online rezervasyon sayfası açık</span></label>
            <label className="check"><input type="checkbox" name="auto_confirm" defaultChecked={r.auto_confirm} /><span>Online rezervasyonları kendiliğinden onayla (kapora istenenler ve çok kez gelmeyenler yine sana sorulur)</span></label>
          </div>
          <div className="box">
            <h2>Kalabalık gruplarda kapora</h2>
            <div className="fields">
              {num("deposit_from", "Kaç kişiden itibaren", r.deposit_from, 1, 60, "Kapora isteme")}
              <label>Kişi başı kapora (₺)<input type="number" name="deposit_per" min={0} step="0.01" defaultValue={Number(r.deposit_per)} /></label>
            </div>
            <label>Ödeme bilgisi (misafirin sayfasında ve WhatsApp mesajında görünür)<textarea name="deposit_note" maxLength={300} defaultValue={r.deposit_note ?? ""} placeholder="IBAN: TR00 0000 ... (Ad Soyad). Açıklamaya adınızı ve tarihi yazın." /></label>
            <p className="muted">Kapora hesaptan düşülür. Masa, servis ya da kuver ücreti olarak ayrıca istenemez (Fiyat Etiketi Yönetmeliği, 30 Ocak 2026).</p>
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
