import Link from "next/link";
import { members, requireOffice, type Matter } from "@/lib/office";
import { MATTERS, STAGES, hour, localDate, ydate } from "@/lib/util";
import { addMatter } from "../actions";
import Flash from "../Flash";
import { Assignee } from "../parts";
import MatterFields from "./fields";

type Row = Matter & { hearings: { starts_at: string; status: string }[]; tasks: { due_on: string; done_at: string | null; kind: string }[] };
export default async function Dosyalar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, { supabase, expert } = await requireOffice(), closed = sp.f === "kapanan";
  let query = supabase.from("matters").select("*, clients(name), hearings(starts_at, status), tasks(due_on, done_at, kind)").order("created_at", { ascending: false }).limit(1000);
  query = closed ? query.eq("stage", "kapandi") : query.neq("stage", "kapandi");
  const qq = (sp.q ?? "").replace(/[%,()*"\\]/g, "").trim();
  const [team, { data }, { data: cs }] = await Promise.all([members(supabase), query, supabase.from("clients").select("id,name").eq("active", true).order("name")]);
  const low = (s?: string | null) => (s ?? "").toLocaleLowerCase("tr"), list = ((data ?? []) as Row[]).filter((x) => !qq || [x.title, x.file_no, x.court, x.opponent, x.clients?.name].some((v) => low(v).includes(low(qq))));
  const now = new Date().toISOString();
  return (
    <>
      <Flash m={sp.m} />
      <div className="row">
        <h1>Dosyalar <span className="muted">{list.length}</span></h1>
        <form style={{ display: "flex", gap: 8 }}><input name="q" defaultValue={sp.q} placeholder="Müvekkil, esas no, karşı taraf" aria-label="Dosya ara" style={{ width: 250 }} />{closed && <input type="hidden" name="f" value="kapanan" />}<button className="ghost">Ara</button></form>
      </div>
      <div className="chips"><Link className={closed ? "" : "on"} href="/app/dosyalar">Açık dosyalar</Link><Link className={closed ? "on" : ""} href="/app/dosyalar?f=kapanan">Kapananlar</Link></div>
      <details className="add" id="yeni" open={!!sp.muvekkil || (!list.length && !qq && !closed)}>
        <summary className="btn">+ Yeni dosya</summary>
        <div className="box">
          {(cs ?? []).length ? (
            <form action={addMatter}>
              <div className="fields"><label>Müvekkil<select name="client_id" required defaultValue={sp.muvekkil ?? ""}><option value="" disabled>Seç</option>{(cs ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><Assignee team={team} /></div>
              <MatterFields expert={expert} /><button>Dosyayı aç</button>
              <p className="muted">Karşı tarafın adı müvekkil listende aranır; çakışma varsa uyarılırsın.</p>
            </form>
          ) : <p className="muted" style={{ margin: 0 }}>Önce <Link href="/app/muvekkiller#yeni">müvekkil ekle</Link>.</p>}
        </div>
      </details>
      <div className="box scroll">
        <table>
          <thead><tr><th>Dosya</th><th>Müvekkil</th><th>Mahkeme, esas no</th><th>Sıradaki duruşma</th><th>İlk süre</th><th>Durum</th></tr></thead>
          <tbody>
            {list.map((x) => {
              const h = x.hearings.filter((y) => y.status === "planli" && y.starts_at > now).map((y) => y.starts_at).sort()[0], s = x.tasks.filter((y) => y.kind === "sure" && !y.done_at).map((y) => y.due_on).sort()[0];
              return <tr key={x.id}><td><Link href={`/app/dosyalar/${x.id}`}><b>{x.title}</b></Link> <span className="muted">{MATTERS[x.kind]}</span> {x.restricted && <span className="tag b">gizli</span>}</td><td><Link href={`/app/muvekkiller/${x.client_id}`}>{x.clients?.name}</Link></td><td>{[x.court, x.file_no].filter(Boolean).join(", ") || "–"}</td><td>{h ? `${ydate(localDate(h))} ${hour(h)}` : "–"}</td><td>{s ? ydate(s) : "–"}</td><td><span className="tag">{STAGES[x.stage]}</span></td></tr>;
            })}
            {!list.length && <tr><td colSpan={6} className="muted">{qq ? "Sonuç yok." : "Dosya yok."}</td></tr>}
          </tbody>
        </table>
      </div>
      {!expert && <p className="muted">Ceza dosyaları ve gizli işaretli dosyalar bu listede görünmez.</p>}
    </>
  );
}
