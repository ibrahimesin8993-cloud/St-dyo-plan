import { requireFirm, siteUrl, type Leave, type Team } from "@/lib/firm";
import { addDays, at, fdate, today } from "@/lib/util";
import { addLeave, deleteLeave, renewLink, saveTeam } from "../actions";
import CopyLink from "../ayarlar/CopyLink";
import Flash from "../Flash";
import { WaButton, teamText } from "../parts";

function TeamForm({ t, sort = 0 }: { t?: Team; sort?: number }) {
  return (
    <form action={saveTeam}>
      {t ? <input type="hidden" name="id" value={t.id} /> : <input type="hidden" name="sort" value={sort} />}
      <div className="fields">
        <label>Ekip adı<input name="name" required maxLength={40} defaultValue={t?.name} placeholder="Ekip 3" /></label>
        <label>Kimler var<input name="members" maxLength={200} defaultValue={t?.members ?? ""} placeholder="Mehmet Usta, Ali" /></label>
        <label>Ekip telefonu<input name="phone" type="tel" maxLength={30} defaultValue={t?.phone ?? ""} placeholder="05xx xxx xx xx" /></label>
      </div>
      <div className="btns" style={{ gap: 18 }}>
        <label className="check"><input type="checkbox" name="online" defaultChecked={t?.online ?? true} /><span>Online taleplere açık</span></label>
        {t && <label className="check"><input type="checkbox" name="active" defaultChecked={t.active} /><span>Çalışıyor</span></label>}
      </div>
      <button className={t ? "ghost" : ""}>{t ? "Kaydet" : "Ekip ekle"}</button>
    </form>
  );
}

export default async function Ekipler({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { supabase, owner } = await requireFirm();
  const t = today(), m0 = t.slice(0, 8) + "01";
  const [{ data: ts }, { data: ls }, { data: js }, site] = await Promise.all([
    supabase.from("teams").select("*").order("active", { ascending: false }).order("sort").order("name"),
    supabase.from("leaves").select("*").gte("ends", t).order("starts"),
    supabase.from("jobs").select("team_id,rating,starts_at,status").not("team_id", "is", null).or(`and(status.eq.bitti,starts_at.gte."${at(m0, "00:00")}"),and(rating.not.is.null,starts_at.gte."${at(addDays(t, -90), "00:00")}")`),
    siteUrl(),
  ]);
  const teams = (ts ?? []) as Team[], leaves = (ls ?? []) as Leave[];
  const month = (id: string) => (js ?? []).filter((j) => j.team_id === id && j.status === "bitti" && new Date(j.starts_at) >= new Date(at(m0, "00:00"))).length;
  const score = (id: string) => { const r = (js ?? []).filter((j) => j.team_id === id && j.rating); return r.length ? `${(r.reduce((a, j) => a + j.rating!, 0) / r.length).toFixed(1).replace(".", ",")} puan (${r.length} yorum)` : "henüz puan yok"; };
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 8 }}>Ekipler</h1>
      <p className="muted">Her ekibin kendi bağlantısı var. Usta şifresiz açar; bugünün ve yarının işlerini, adresi, yol tarifini görür, işi başlatıp bitirir, kullandığı malzemeyi ve aldığı parayı yazar.</p>
      <div className="grid2">
        {teams.map((x) => (
          <div className="box" key={x.id + JSON.stringify(x)}>
            <h2>{x.name} {!x.active && <span className="tag r">kapalı</span>}</h2>
            <p className="muted" style={{ marginTop: -4 }}>Bu ay {month(x.id)} iş bitirdi · {score(x.id)}</p>
            {x.active && (
              <>
                <CopyLink url={`${site}/e/${x.token}`} />
                <div className="btns" style={{ margin: "8px 0 14px", alignItems: "center" }}>
                  {x.phone && <WaButton phone={x.phone} text={teamText(x, site)} label="Bağlantıyı ekibe gönder" />}
                  {owner && <form action={renewLink}><input type="hidden" name="id" value={x.id} /><button className="link">Bağlantıyı yenile</button></form>}
                </div>
              </>
            )}
            {owner && <TeamForm t={x} />}
          </div>
        ))}
        {owner && <div className="box" key={"yeni" + teams.length}><h2>Yeni ekip</h2><TeamForm sort={teams.length + 1} /></div>}
        <div className="box" key={"izin" + leaves.length}>
          <h2>İzin ve tatil günleri</h2>
          <form action={addLeave}>
            <div className="fields">
              <label>Kim<select name="team_id"><option value="">Bütün firma (bayram, tatil)</option>{teams.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
              <label>İlk gün<input type="date" name="starts" required min={t} /></label>
              <label>Son gün<input type="date" name="ends" min={t} /></label>
              <label>Açıklama<input name="note" maxLength={100} placeholder="Ör. Ramazan Bayramı" /></label>
            </div>
            <button className="ghost">İzni ekle</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>{leaves.map((l) => <li key={l.id}><span><b>{l.team_id ? teams.find((x) => x.id === l.team_id)?.name : "Bütün firma"}</b> <span className="muted">{fdate(l.starts)}{l.ends > l.starts && ` – ${fdate(l.ends)}`}{l.note && ` · ${l.note}`}</span></span><form action={deleteLeave}><input type="hidden" name="id" value={l.id} /><button className="danger">sil</button></form></li>)}</ul>
          <p className="muted">İzin gününe düşen planlı işler ekipsiz kalır ve Panel&apos;de çıkar. Hastalık gibi sağlık nedenlerini yazma, “izinli” yeterli.</p>
        </div>
      </div>
    </>
  );
}
