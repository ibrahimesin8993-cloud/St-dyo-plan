import Link from "next/link";
import { notFound } from "next/navigation";
import { HEARING_Q, TASK_Q, members, requireOffice, siteUrl, type Charge, type Hearing, type Matter, type Task } from "@/lib/office";
import { CHARGE, HEARING, MATTERS, STAGES, UUID, fdate, hour, localDate, stamp, tl, today, ydate } from "@/lib/util";
import { addCharge, addDeadline, addHearing, addNote, deleteMatter, deleteNote, deleteTask, moveTask, updateHearing, updateMatter } from "../../actions";
import Flash from "../../Flash";
import { Assignee, HearingLine, TaskLine } from "../../parts";
import DeadlineFields from "../DeadlineFields";
import MatterFields from "../fields";

export default async function Dosya({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params, { m } = await searchParams;
  if (!UUID.test(id)) notFound();
  const { supabase, office, expert } = await requireOffice();
  const [team, { data }, { data: hs }, { data: ts }, { data: ns }, { data: ch }, site] = await Promise.all([
    members(supabase),
    supabase.from("matters").select("*, clients(name, contact, phone, token, share_page)").eq("id", id).maybeSingle(),
    supabase.from("hearings").select(HEARING_Q).eq("matter_id", id).order("starts_at", { ascending: false }),
    supabase.from("tasks").select(TASK_Q).eq("matter_id", id).order("due_on"),
    supabase.from("matter_notes").select("*").eq("matter_id", id).order("created_at", { ascending: false }),
    supabase.from("charges").select("*").eq("matter_id", id).order("due_on", { ascending: false }),
    siteUrl(),
  ]);
  if (!data) notFound();
  const x = data as Matter, here = `/app/dosyalar/${id}`, hearings = (hs ?? []) as Hearing[], now = new Date().toISOString(), next = hearings.filter((h) => h.status === "planli" && h.starts_at >= now).reverse(), wait = hearings.filter((h) => h.status === "planli" && h.starts_at < now), past = hearings.filter((h) => h.status !== "planli"), tasks = (ts ?? []) as Task[], charges = (ch ?? []) as Charge[];
  const { data: hit } = x.opponent ? await supabase.rpc("conflicts", { p_office: office.id, p_client: "", p_opponent: x.opponent }) : { data: [] }, warn = (hit ?? []) as string[];
  const edit = (h: Hearing) => (
    <details><summary className="more">Değiştir</summary>
      <form action={updateHearing} key={JSON.stringify(h)}><input type="hidden" name="id" value={h.id} /><input type="hidden" name="back" value={here} />
        <div className="fields"><label>Gün<input type="date" name="day" required defaultValue={localDate(h.starts_at)} /></label><label>Saat<input type="time" name="time" required defaultValue={hour(h.starts_at)} /></label><label>Yer<input name="place" maxLength={160} defaultValue={h.place ?? ""} /></label><Assignee team={team} value={h.assignee} /><label>Durum<select name="status" defaultValue={h.status}><option value="planli">Bekleniyor</option><option value="yapildi">Yapıldı</option><option value="iptal">İptal</option></select></label></div>
        <label>Sonuç<textarea name="result" maxLength={1000} defaultValue={h.result ?? ""} /></label><button className="ghost">Kaydet</button></form></details>
  );
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/dosyalar">← Dosyalar</Link></p>
      <div className="row"><h1>{x.title} {x.restricted && <span className="tag b">gizli</span>}</h1><span className="tag">{STAGES[x.stage]}</span></div>
      <p className="muted" style={{ marginTop: -6 }}><Link href={`/app/muvekkiller/${x.client_id}`}>{x.clients?.name}</Link>{[MATTERS[x.kind], x.court, x.file_no, x.opponent && `karşı taraf ${x.opponent}`, team.find((t) => t.user_id === x.assignee)?.name].filter(Boolean).map((v) => ` · ${v}`)}</p>
      {warn.length > 0 && <div className="note warn">Menfaat çatışması olabilir: {warn.join("; ")}.</div>}
      {wait.map((h) => (
        <div className="box alert" key={h.id}>
          <h2>{fdate(localDate(h.starts_at), true)} {HEARING[h.kind].toLocaleLowerCase("tr")} sonucu</h2>
          <form action={addHearing}><input type="hidden" name="matter_id" value={id} /><input type="hidden" name="prev" value={h.id} /><input type="hidden" name="kind" value="durusma" /><input type="hidden" name="assignee" value={h.assignee ?? ""} />
            <label>Ne oldu? (ara karar, verilen süre)<textarea name="result" maxLength={1000} /></label>
            <div className="fields"><label>Yeni duruşma günü<input type="date" name="day" required min={today()} /></label><label>Saat<input type="time" name="time" required /></label><label>Yer<input name="place" maxLength={160} defaultValue={h.place ?? ""} /></label></div>
            <button>Sonucu ve yeni günü kaydet</button></form>
          <p className="muted" style={{ marginBottom: 0 }}>Yeni gün verilmediyse yalnızca durumunu değiştir:</p>{edit(h)}
        </div>
      ))}
      <div className="cols">
        <div className="box">
          <h2>Süreler ve işler</h2>
          <ul className="list">{tasks.map((t) => (
            <TaskLine key={t.id} x={t} team={team} back={here}>
              <details><summary className="more">Değiştir</summary><form action={moveTask} className="btns" style={{ alignItems: "end" }}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value={here} /><label>Son gün<input type="date" name="due_on" required defaultValue={t.due_on} /></label><Assignee team={team} value={t.assignee} /><button className="ghost">Kaydet</button></form><form action={deleteTask}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="back" value={here} /><button className="danger">Sil</button></form></details>
            </TaskLine>
          ))}</ul>
          {!tasks.length && <p className="muted">Yazılmış süre yok.</p>}
        </div>
        <div className="box" id="sure">
          <h2>Süre hesapla ve ekle</h2>
          <form action={addDeadline} key={tasks.length}><input type="hidden" name="matter_id" value={id} /><input type="hidden" name="back" value={here} />
            <DeadlineFields recess={x.recess} day={today()} /><Assignee team={team} value={x.assignee} /><button>Son günü hesapla ve ekle</button></form>
          <p className="muted" style={{ marginBottom: 0 }}>Tebliğ günü sayılmaz. Özel kanundaki farklı kuralları bilmez; son günü her zaman kendin de doğrula.</p>
        </div>
        <div className="box">
          <h2>Duruşmalar</h2>
          <ul className="list">{next.map((h) => <HearingLine key={h.id} h={h} team={team} office={office.name} site={site} />)}</ul>
          {next.map((h) => <div key={h.id}>{next.length > 1 && <span className="muted">{ydate(localDate(h.starts_at))}</span>}{edit(h)}</div>)}
          {!next.length && <p className="muted">İleri tarihli duruşma yok.</p>}
          <details open={!hearings.length}><summary className="more">Duruşma ekle</summary>
            <form action={addHearing} key={hearings.length}><input type="hidden" name="matter_id" value={id} />
              <div className="fields"><label>Tür<select name="kind">{Object.entries(HEARING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><label>Gün<input type="date" name="day" required /></label><label>Saat<input type="time" name="time" required /></label><label>Yer<input name="place" maxLength={160} defaultValue={x.court ?? ""} /></label><Assignee team={team} value={x.assignee} label="Kim giriyor" /></div>
              <button className="ghost">Duruşmayı ekle</button></form></details>
          {past.length > 0 && <><h3 style={{ fontSize: 16, marginTop: 14 }}>Geçmiş</h3>{past.map((h) => <div className="line" key={h.id}><b>{ydate(localDate(h.starts_at))}</b> <span className="muted">{HEARING[h.kind]}{h.status === "iptal" && ", iptal"}</span>{h.result && <p className="body">{h.result}</p>}{edit(h)}</div>)}</>}
        </div>
        {expert && (
          <div className="box" id="notlar">
            <h2>Dosya notları</h2>
            <p className="muted">Yalnızca büro sahibi ve avukat / mali müşavir görür.</p>
            <form action={addNote} key={(ns ?? []).length}><input type="hidden" name="id" value={id} /><label>Not<textarea name="body" required maxLength={4000} /></label><button className="ghost">Notu kaydet</button></form>
            {(ns ?? []).map((n) => <div className="line" key={n.id}><span className="muted">{stamp(n.created_at)}{team.find((t) => t.user_id === n.author) && `, ${team.find((t) => t.user_id === n.author)!.name}`}</span><p className="body">{n.body}</p><form action={deleteNote} className="inline"><input type="hidden" name="id" value={id} /><input type="hidden" name="note" value={n.id} /><button className="danger">sil</button></form></div>)}
          </div>
        )}
        <div className="box">
          <h2>Ücret ve masraf</h2>
          <ul className="list">{charges.map((c) => <li key={c.id}><span>{c.title} <span className="muted">{ydate(c.due_on)}</span></span><b>{tl(c.total)}</b></li>)}</ul>
          <form action={addCharge} key={charges.length}><input type="hidden" name="client_id" value={x.client_id} /><input type="hidden" name="matter_id" value={id} /><input type="hidden" name="back" value={here} />
            <div className="fields"><label>Tür<select name="kind"><option value="ucret">{CHARGE.ucret}</option><option value="masraf">{CHARGE.masraf} (harç, posta)</option></select></label><label>Açıklama<input name="title" maxLength={120} placeholder="Ör. vekâlet ücreti 1. taksit" /></label><label>Tutar (₺, KDV hariç)<input type="number" name="amount" min={0.01} step="0.01" required /></label><label>Son ödeme<input type="date" name="due_on" defaultValue={today()} /></label></div>
            <button className="ghost">Hesaba yaz</button></form>
          {x.restricted && <p className="muted">Bakiyeyi çalışan da gördüğü için bu dosyanın ücretleri &quot;Dosya ücreti&quot; adıyla yazılır.</p>}
        </div>
        <div className="box">
          <h2>Dosya bilgileri</h2>
          <form action={updateMatter} key={JSON.stringify(x)}><input type="hidden" name="id" value={id} />
            <MatterFields x={x} expert={expert} />
            <div className="fields"><label>Durum<select name="stage" defaultValue={x.stage}>{Object.entries(STAGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label><Assignee team={team} value={x.assignee} /></div>
            <button className="ghost">Bilgileri kaydet</button></form>
          {expert && <details><summary className="more">Dosyayı sil</summary><form action={deleteMatter} className="btns" style={{ alignItems: "end" }}><input type="hidden" name="id" value={id} /><label style={{ margin: 0 }}>Onay için SİL yaz <input name="confirm" autoComplete="off" style={{ width: 140 }} /></label><button className="danger">Kalıcı sil</button></form></details>}
        </div>
      </div>
    </>
  );
}
