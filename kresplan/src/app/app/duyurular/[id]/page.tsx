import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSchool, type Summary } from "@/lib/school";
import { fdate, localDate, localTime } from "@/lib/util";
import CopyLink from "../../ayarlar/CopyLink";
import { deleteAnnouncement } from "../../actions";
import Flash from "../../Flash";
import { WaButton, msg, siteUrl, type Ann } from "../../parts";

export default async function Duyuru({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, school, office } = await requireSchool();
  const { data } = await supabase.from("announcements").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const a = data as Ann;
  let q = supabase.from("child_summary").select("child_id,name,guardian_name,guardian_phone").eq("status", "aktif").order("name");
  if (a.class_id) q = q.eq("class_id", a.class_id);
  const [{ data: kids }, { data: reads }, { data: links }, { data: cls }] = await Promise.all([
    q,
    supabase.from("announcement_reads").select("child_id,read_at").eq("announcement_id", id),
    office ? supabase.from("child_links").select("child_id,token") : Promise.resolve({ data: [] }),
    a.class_id ? supabase.from("classes").select("name").eq("id", a.class_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const site = await siteUrl();
  const seen = new Map((reads ?? []).map((r) => [r.child_id, r.read_at as string]));
  const tok = new Map((links ?? []).map((l) => [l.child_id, l.token as string]));
  const list = ((kids ?? []) as Summary[]).sort((x, y) => Number(seen.has(x.child_id)) - Number(seen.has(y.child_id)));
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/duyurular">← Duyurular</Link></p>
      <div className="grid2">
        <div className="box">
          <h1 style={{ fontSize: 26 }}>{a.title}</h1>
          <p className="muted">{fdate(localDate(a.created_at), true)} · {cls?.name ?? "Tüm okul"}{a.event_date && ` · Etkinlik: ${fdate(a.event_date, true)}`}</p>
          <p className="pre">{a.body}</p>
          <h3 style={{ margin: "16px 0 8px" }}>WhatsApp grubuna yapıştır</h3>
          <CopyLink url={msg.ann(school.name, a)} open={false} />
          {office && <form action={deleteAnnouncement} style={{ marginTop: 14 }}><input type="hidden" name="id" value={id} /><button className="danger">Duyuruyu sil</button></form>}
        </div>
        <div className="box">
          <h2>Veliler · {list.filter((c) => seen.has(c.child_id)).length}/{list.length} okudu</h2>
          <ul className="list">
            {list.map((c) => {
              const r = seen.get(c.child_id), t = tok.get(c.child_id);
              return (
                <li key={c.child_id}>
                  <span><Link href={`/app/cocuklar/${c.child_id}`}>{c.name}</Link> <span className="muted">{c.guardian_name ? `· ${c.guardian_name}` : ""}</span></span>
                  {r ? <span className="tag g">Okudu · {fdate(localDate(r))} {localTime(r)}</span> : <WaButton phone={c.guardian_phone} text={msg.ann(school.name, a, t && `${site}/v/${t}`)} label="Gönder" />}
                </li>
              );
            })}
            {!list.length && <li className="muted">Bu duyurunun ulaşacağı aktif çocuk yok</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
