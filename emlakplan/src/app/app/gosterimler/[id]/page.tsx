import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOffice, type Agent, type Listing, type Viewing } from "@/lib/office";
import { INTEREST, LISTING, VIEWING, localDate, localTime, place, priceOf, specs, when } from "@/lib/util";
import { saveResult, saveViewing, setViewingStatus } from "../../actions";
import Flash from "../../Flash";
import { AgentSelect, Tag, WaButton, hi, msg } from "../../parts";

type V = Viewing & { listings: Listing | null; customers: { id: string; name: string; phone: string | null } | null; agents: { name: string } | null };

export default async function Gosterim({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, office, admin, me } = await requireOffice();
  const [{ data }, { data: ag }] = await Promise.all([
    supabase.from("viewings").select("*, listings(*), customers(id,name,phone), agents(name)").eq("id", id).maybeSingle(),
    supabase.from("agents").select("*").order("name"),
  ]);
  if (!data) notFound();
  const v = data as V, l = v.listings!, c = v.customers, started = new Date(v.starts_at).getTime() <= Date.now();
  const { data: priv } = await supabase.from("listing_private").select("address").eq("listing_id", v.listing_id).maybeSingle();
  const mine = admin || v.agent_id === me, open = v.status === "talep" || v.status === "planli";
  const Status = ({ to, label, cls = "link" }: { to: string; label: string; cls?: string }) => (
    <form action={setViewingStatus} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={to} /><button className={cls}>{label}</button></form>
  );
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/gosterimler?d=${localDate(v.starts_at)}`}>← Gösterimler</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{when(v.starts_at)} <Tag map={VIEWING} value={v.status} /></h1>
        <div className="btns">
          {v.status !== "iptal" && <Link className="btn ghost" href={`/app/gosterimler/${id}/belge`}>Gösterme belgesi</Link>}
          {v.status === "planli" && <WaButton phone={c?.phone} text={msg.planned(office.name, c?.name ?? "", l.title, v.starts_at, v.agents?.name)} label="Randevuyu gönder" />}
          {v.status !== "planli" && <WaButton phone={c?.phone} text={hi(c?.name)} label="Yaz" />}
        </div>
      </div>
      {open && l.status !== "aktif" && l.status !== "kapora" && <div className="note warn">Bu portföy artık {LISTING[l.status][0].toLocaleLowerCase("tr-TR")}. Gösterimi iptal edip müşteriye haber ver.</div>}
      <div className="grid2">
        <div className="box">
          <h2>Kim, nereyi görecek</h2>
          <ul className="list">
            <li><span className="muted">Müşteri</span>{c ? <Link href={`/app/musteriler/${c.id}`}>{c.name}</Link> : <span>Başka danışmanın müşterisi</span>}</li>
            <li><span className="muted">Portföy</span><Link href={`/app/portfoy/${l.id}`}>{l.no} · {l.title}</Link></li>
            <li><span className="muted">Bölge</span><span>{place(l)}</span></li>
            {priv?.address && <li><span className="muted">Açık adres</span><span style={{ textAlign: "right" }}>{priv.address}</span></li>}
            <li><span className="muted">Özellik ve fiyat</span><span style={{ textAlign: "right" }}>{specs(l)} · {priceOf(l)}</span></li>
            <li><span className="muted">Danışman</span><span>{v.agents?.name ?? "Atanmadı"}</span></li>
          </ul>
          {priv?.address && <p><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${priv.address} ${l.district} ${l.city}`)}`} target="_blank" rel="noopener noreferrer">Haritada aç</a></p>}
        </div>
        {mine && v.status !== "yapildi" && <div className="box">
          <h2>{v.status === "talep" ? "Müşterinin istediği saati onayla ya da değiştir" : "Saati değiştir"}</h2>
          <form action={saveViewing} key={v.starts_at + v.status}>
            <input type="hidden" name="id" value={id} />
            <div className="fields">
              <label>Tarih<input name="date" type="date" required defaultValue={localDate(v.starts_at)} /></label>
              <label>Saat<input name="time" type="time" required defaultValue={localTime(v.starts_at)} /></label>
              <label>Süre (dk)<input name="minutes" type="number" min={10} max={240} step={5} defaultValue={v.minutes} /></label>
              {admin && <label>Danışman<AgentSelect agents={(ag ?? []) as Agent[]} value={v.agent_id} /></label>}
            </div>
            <button>{v.status === "talep" ? "Randevuyu onayla" : v.status === "planli" ? "Kaydet" : "Yeniden planla"}</button>
          </form>
          {open && <div className="btns" style={{ marginTop: 10 }}>
            {started && v.status === "planli" && <Status to="gelmedi" label="Müşteri gelmedi" cls="danger" />}
            <Status to="iptal" label={v.status === "talep" ? "İsteği reddet" : "İptal et"} cls="danger" />
          </div>}
        </div>}
        {mine && started && (v.status === "planli" || v.status === "yapildi") && <div className="box">
          <h2>Gösterim sonucu</h2>
          <form action={saveResult} key={JSON.stringify(v)}>
            <input type="hidden" name="id" value={id} />
            <fieldset className="opts"><legend>Müşteri ne dedi?</legend><div>{Object.entries(INTEREST).map(([k, [t]]) => <label key={k} className="check"><input type="radio" name="interest" value={k} required defaultChecked={v.interest === k} /><span>{t}</span></label>)}</div></fieldset>
            <label>Not<input name="feedback" maxLength={500} defaultValue={v.feedback ?? ""} placeholder="Ör. mutfağı küçük buldu, fiyatta pazarlık istiyor" /></label>
            <label className="check"><input type="checkbox" name="signed" defaultChecked={!!v.signed_at} /><span>Taşınmaz gösterme belgesi imzalandı</span></label>
            <button>Sonucu kaydet</button>
          </form>
        </div>}
      </div>
    </>
  );
}
