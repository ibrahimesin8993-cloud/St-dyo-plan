import { members, requireOffice, siteUrl, type DayOff } from "@/lib/office";
import { ROLES, addDays, stamp, today, ydate } from "@/lib/util";
import { addDayOff, addInvite, deleteDayOff, deleteInvite, removeMember, saveMember } from "../actions";
import Flash from "../Flash";
import CopyLink from "../ayarlar/CopyLink";

export default async function Ekip({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams, { supabase, office, owner } = await requireOffice();
  const [team, { data: inv }, { data: off }, site] = await Promise.all([members(supabase), supabase.from("office_invites").select("*").gt("expires_at", new Date().toISOString()).order("created_at"), supabase.from("days_off").select("*").gte("ends", addDays(today(), -30)).order("starts"), siteUrl()]);
  return (
    <>
      <Flash m={m} />
      <h1 style={{ marginBottom: 14 }}>Ekip ve tatil</h1>
      <div className="grid2">
        <div className="box">
          <h2>Bürodakiler</h2>
          {team.map((u) => (
            <details className="line" key={u.user_id}><summary><b>{u.name}</b> <span className="muted">{ROLES[u.role]}{!u.meets && ", görüşme almıyor"}</span></summary>
              {owner && <div style={{ paddingTop: 12 }}>
                <form action={saveMember} key={JSON.stringify(u)}><input type="hidden" name="user_id" value={u.user_id} /><div className="fields"><label>Ad<input name="name" required maxLength={60} defaultValue={u.name} /></label>{u.role !== "owner" && <label>Yetki<select name="role" defaultValue={u.role}><option value="uzman">{ROLES.uzman}</option><option value="staff">{ROLES.staff}</option></select></label>}</div>
                  <label className="check"><input type="checkbox" name="meets" defaultChecked={u.meets} /><span>Online görüşme talebi alabilir</span></label><button className="ghost">Kaydet</button></form>
                {u.role !== "owner" && <form action={removeMember}><input type="hidden" name="user_id" value={u.user_id} /><button className="danger">Bürodan çıkar</button></form>}
              </div>}
            </details>
          ))}
          <p className="muted" style={{ marginBottom: 0 }}><b>Avukat / mali müşavir</b> gizli dosyaları ve dosya notlarını görür. <b>Çalışan</b> beyanname, evrak, ücret ve gizli olmayan dosyalarla çalışır. Ayarları ve kalıcı silmeyi yalnızca büro sahibi yapar.</p>
        </div>
        {owner && (
          <div className="box">
            <h2>Kişi davet et</h2>
            <form action={addInvite} key={(inv ?? []).length}><div className="fields"><label>Adı<input name="name" required maxLength={60} /></label><label>Yetki<select name="role" defaultValue="staff"><option value="staff">{ROLES.staff}</option><option value="uzman">{ROLES.uzman}</option></select></label></div><button>Davet bağlantısı oluştur</button></form>
            {(inv ?? []).map((i) => <div className="line" key={i.id}><b>{i.name}</b> <span className="muted">{ROLES[i.role]}, {stamp(i.expires_at)} tarihine kadar</span><CopyLink url={`${site}/davet/${i.token}`} /><form action={deleteInvite}><input type="hidden" name="id" value={i.id} /><button className="danger">Daveti iptal et</button></form></div>)}
            <p className="muted" style={{ marginBottom: 0 }}>Kişi bağlantıyı açar, kendi e-postası ve şifresiyle katılır. Bağlantı bir kez kullanılır.</p>
          </div>
        )}
        <div className="box" id="tatil">
          <h2>Tatiller</h2>
          <p className="muted">Hafta sonları ve sabit resmî tatiller zaten bellidir. Buraya dinî bayramları ve büronun kapalı olduğu günleri yaz.</p>
          <ul className="list">{((off ?? []) as DayOff[]).map((d) => <li key={d.id}><span><b>{d.name}</b> <span className="muted">{ydate(d.starts)}{d.ends > d.starts && ` – ${ydate(d.ends)}`}</span></span><span className="btns" style={{ alignItems: "center" }}><span className={`tag ${d.official ? "w" : ""}`}>{d.official ? "resmî" : "büro kapalı"}</span>{owner && <form action={deleteDayOff}><input type="hidden" name="id" value={d.id} /><button className="danger">sil</button></form>}</span></li>)}</ul>
          {owner && <form action={addDayOff} key={(off ?? []).length} style={{ marginTop: 12 }}><div className="fields"><label>Ad<input name="name" required maxLength={80} placeholder="Ör. Ramazan Bayramı" /></label><label>İlk gün<input type="date" name="starts" required /></label><label>Son gün<input type="date" name="ends" /></label></div>
            <label className="check"><input type="checkbox" name="official" /><span>Resmî tatil: son gün bu tarihlere gelirse ilk iş gününe kaysın (arife yarım günü yazma)</span></label><button className="ghost">Tatili ekle</button></form>}
          <p className="muted" style={{ marginBottom: 0 }}>{office.name} takviminde bu günler taralı görünür, online görüşme verilmez.</p>
        </div>
      </div>
    </>
  );
}
