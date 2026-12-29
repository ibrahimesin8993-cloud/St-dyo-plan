import { requireStudio, siteUrl, type Leave, type Resource } from "@/lib/studio";
import { fdate, tl, today } from "@/lib/util";
import { addLeave, deleteLeave, payFees, renewLink, saveResource } from "../actions";
import CopyLink from "../ayarlar/CopyLink";
import Flash from "../Flash";
import { WaButton, crewText } from "../parts";

function ResourceForm({ r, kind, sort = 0 }: { r?: Resource; kind: "kisi" | "salon"; sort?: number }) {
  return (
    <form action={saveResource}>
      {r ? <input type="hidden" name="id" value={r.id} /> : <><input type="hidden" name="sort" value={sort} /><input type="hidden" name="kind" value={kind} /></>}
      <div className="fields" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>
        <label>{kind === "kisi" ? "Ad soyad" : "Salon adı"}<input name="name" required maxLength={60} defaultValue={r?.name} placeholder={kind === "kisi" ? "" : "Ör. Beyaz fon salonu"} /></label>
        {kind === "kisi" && <><label>Görevi<input name="job" maxLength={40} defaultValue={r?.job ?? ""} placeholder="Fotoğraf, video, drone" /></label><label>Telefon<input name="phone" type="tel" maxLength={30} defaultValue={r?.phone ?? ""} placeholder="05xx xxx xx xx" /></label><label>Çekim başına ücreti (₺)<input type="number" name="fee" min={0} step="0.01" required defaultValue={Number(r?.fee ?? 0)} /></label></>}
      </div>
      <div className="btns" style={{ gap: 18 }}>
        <label className="check"><input type="checkbox" name="online" defaultChecked={r?.online ?? true} /><span>Online gün hesabına kat</span></label>
        {r && <label className="check"><input type="checkbox" name="active" defaultChecked={r.active} /><span>{kind === "kisi" ? "Çalışıyor" : "Kullanımda"}</span></label>}
      </div>
      <button className={r ? "ghost" : ""}>{r ? "Kaydet" : kind === "kisi" ? "Kişiyi ekle" : "Salonu ekle"}</button>
    </form>
  );
}

export default async function Ekip({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, owner } = await requireStudio(), t = today();
  const [{ data: rs }, { data: ls }, { data: fs }, site] = await Promise.all([
    supabase.from("resources").select("*").order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("leaves").select("*").gte("ends", t).order("starts"),
    supabase.from("shoot_crew").select("shoot_id,resource_id,fee,shoots!inner(status)").eq("shoots.status", "cekildi").is("fee_paid_at", null).gt("fee", 0),
    siteUrl(),
  ]);
  const all = (rs ?? []) as Resource[], leaves = (ls ?? []) as Leave[], people = all.filter((r) => r.kind === "kisi"), rooms = all.filter((r) => r.kind === "salon");
  const owed = people.map((r) => { const l = (fs ?? []).filter((f) => f.resource_id === r.id); return { r, ids: l.map((f) => f.shoot_id as string), sum: l.reduce((a, f) => a + Number(f.fee), 0) }; }).filter((o) => o.ids.length);
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 8 }}>Ekip ve salon</h1>
      <p className="muted">Kendini, asistanını ve dışarıdan çağırdığın fotoğrafçıları ekle. Herkesin kendi bağlantısı var; şifresiz açar, çekim saatini, yeri, listeyi görür. Tutarları görmez.</p>
      <div className="grid2">
        {people.map((r) => (
          <div className="box" key={r.id + JSON.stringify(r)}>
            <h2>{r.name} <span className="muted">{r.job}</span> {!r.active && <span className="tag r">kapalı</span>}</h2>
            {r.active && (
              <>
                <CopyLink url={`${site}/e/${r.token}`} />
                <div className="btns" style={{ margin: "8px 0 14px", alignItems: "center" }}>
                  {r.phone && <WaButton phone={r.phone} text={crewText(r, site)} label="Bağlantısını gönder" />}
                  {owner && <form action={renewLink}><input type="hidden" name="id" value={r.id} /><button className="link">Bağlantıyı yenile</button></form>}
                </div>
              </>
            )}
            {owner && <details className="line" open={false}><summary className="more">Bilgilerini düzenle</summary><ResourceForm r={r} kind="kisi" /></details>}
          </div>
        ))}
        {owner && <div className="box" key={"yeni" + people.length}><h2>Yeni kişi</h2><ResourceForm kind="kisi" sort={people.length + 1} /></div>}
        <div className="box" key={"salon" + rooms.length + JSON.stringify(rooms)}>
          <h2>Stüdyo salonları</h2>
          {rooms.map((r) => owner ? <details key={r.id} className="line"><summary><b>{r.name}</b> {!r.active && <span className="tag r">kapalı</span>}</summary><ResourceForm r={r} kind="salon" /></details> : <p key={r.id} className="line">{r.name}</p>)}
          {!rooms.length && <p className="muted">Stüdyon varsa salonları ekle; aynı salona iki çekim yazılamaz.</p>}
          {owner && <details className="line"><summary className="more">+ Salon ekle</summary><ResourceForm kind="salon" sort={rooms.length + 1} /></details>}
        </div>
        <div className="box">
          <h2>Ödenecek ekip ücretleri</h2>
          <ul className="list">{owed.map(({ r, ids, sum }) => <li key={r.id}><span><b>{r.name}</b> <span className="muted">{ids.length} çekim, {tl(sum)}</span></span><form action={payFees}><input type="hidden" name="resource_id" value={r.id} /><input type="hidden" name="shoots" value={ids.join(",")} /><button className="small">Ödedim</button></form></li>)}</ul>
          {!owed.length && <p className="muted">Ödenmemiş ücret yok. Çekilen işlerin ücreti buraya düşer.</p>}
        </div>
        <div className="box" key={"izin" + leaves.length}>
          <h2>İzin ve kapalı günler</h2>
          <form action={addLeave}>
            <div className="fields">
              <label>Kim<select name="resource_id"><option value="">Bütün stüdyo</option>{all.filter((r) => r.active).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
              <label>İlk gün<input type="date" name="starts" required min={t} /></label>
              <label>Son gün<input type="date" name="ends" min={t} /></label>
              <label>Açıklama<input name="note" maxLength={100} placeholder="Ör. bayram" /></label>
            </div>
            <button className="ghost">İzni ekle</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>{leaves.map((l) => <li key={l.id}><span><b>{l.resource_id ? all.find((r) => r.id === l.resource_id)?.name : "Bütün stüdyo"}</b> <span className="muted">{fdate(l.starts)}{l.ends > l.starts && ` – ${fdate(l.ends)}`}{l.note && ` · ${l.note}`}</span></span><form action={deleteLeave}><input type="hidden" name="id" value={l.id} /><button className="danger">sil</button></form></li>)}</ul>
          <p className="muted">O günlerdeki çekimlerin ekibi eksilir ve Panel&apos;de çıkar. Hastalık gibi sağlık nedenlerini yazma, “izinli” yeterli.</p>
        </div>
      </div>
    </>
  );
}
