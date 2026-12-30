import { members, requireOffice, siteUrl, type Meeting } from "@/lib/office";
import { addDays, at, fdate, hour, localDate, today } from "@/lib/util";
import { addMeeting } from "../actions";
import Flash from "../Flash";
import { MeetingButtons, MeetingTag } from "../parts";
import CopyLink from "../ayarlar/CopyLink";

export default async function Gorusmeler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, { supabase, office, user } = await requireOffice(), t = today();
  const [team, { data }, { data: cs }, site] = await Promise.all([members(supabase), supabase.from("meetings").select("*").gte("starts_at", at(addDays(t, -30), "00:00")).order("starts_at").limit(500), supabase.from("clients").select("id,name").eq("active", true).order("name"), siteUrl()]);
  const all = (data ?? []) as Meeting[], now = new Date().toISOString(), next = all.filter((x) => ["talep", "onayli"].includes(x.status) && localDate(x.starts_at) >= t), past = all.filter((x) => !next.includes(x)).reverse();
  const row = (x: Meeting) => <li key={x.id}><span><b>{fdate(localDate(x.starts_at), true)} {hour(x.starts_at)}</b> {x.name}<br /><span className="muted">{[x.phone, x.topic, `${x.minutes} dk`, team.find((u) => u.user_id === x.user_id)?.name, x.source === "online" && "internetten", x.note].filter(Boolean).join(" · ")}</span></span><span className="btns" style={{ alignItems: "center" }}><MeetingTag s={x.status} /><MeetingButtons x={x} back="/app/gorusmeler" office={office.name} site={site} address={office.address} /></span></li>;
  const wait = past.filter((x) => x.status === "onayli" && x.starts_at < now);
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 14 }}>Görüşmeler</h1>
      <div className="box"><h2>Sıradaki görüşmeler <span className="muted">{next.length}</span></h2><ul className="list">{next.map(row)}</ul>{!next.length && <p className="muted">İleri tarihli görüşme yok.</p>}</div>
      {wait.length > 0 && <div className="box alert"><h2>Günü geçti, sonucu yazılmadı</h2><ul className="list">{wait.map(row)}</ul></div>}
      <div className="grid2">
        <div className="box">
          <h2>Görüşme ekle</h2>
          <form action={addMeeting}>
            <div className="fields">
              <label>Müvekkil<select name="client_id"><option value="">Müvekkil değil</option>{(cs ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label>Müvekkil değilse adı<input name="name" maxLength={100} /></label><label>Telefon<input name="phone" type="tel" maxLength={30} /></label>
              <label>Gün<input type="date" name="day" required defaultValue={t} /></label><label>Saat<input type="time" name="time" required /></label><label>Süre (dk)<input type="number" name="minutes" min={10} max={480} required defaultValue={office.meeting_min} /></label>
              <label>Kiminle<select name="user_id" defaultValue={user.id}>{team.map((u) => <option key={u.user_id} value={u.user_id}>{u.name}</option>)}</select></label><label>Konu<input name="topic" maxLength={80} list="konular" /></label>
            </div>
            <datalist id="konular">{office.topics.map((x) => <option key={x} value={x} />)}</datalist><button>Görüşmeyi ekle</button>
          </form>
        </div>
        <div className="box">
          <h2>Online görüşme talebi</h2>
          <p className="muted">Bu sayfayı büronun kendi sitesine ya da WhatsApp profiline ekle. Kişi konu, gün ve saat seçer; sen onaylayana kadar talep olarak durur.</p>
          <CopyLink url={`${site}/r/${office.slug}`} />{!office.booking_enabled && <p className="err">Şu an kapalı, Ayarlar&apos;dan açabilirsin.</p>}
          <p className="muted" style={{ marginBottom: 0 }}>Avukatların ve mali müşavirlerin reklam yasağı var. Sayfada fiyat, övgü ve müvekkil adı gösterilmez; bağlantıyı reklam vererek yayma.</p>
        </div>
      </div>
      {past.length > wait.length && <div className="box"><h2>Son 30 gün</h2><ul className="list">{past.filter((x) => !wait.includes(x)).map(row)}</ul></div>}
    </>
  );
}
