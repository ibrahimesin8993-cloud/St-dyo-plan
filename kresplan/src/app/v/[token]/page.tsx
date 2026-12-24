import Link from "next/link";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ATT, fdate, localDate, monthName, spread, tl, today } from "@/lib/util";
import { dayParts, type Att } from "../../app/parts";

type Pub = {
  name: string; class: string | null; teacher: string | null; school: string; school_phone: string | null; days: Att[];
  announcements: { id: string; title: string; body: string; event_date: string | null; created_at: string; read: boolean }[];
  paid: number; dues: { period: string; due_date: string; amount: number; kind: string; note: string | null }[];
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const metadata = { title: "Veli sayfası", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

async function ack(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? ""), id = String(f.get("id") ?? "");
  if (!UUID.test(token) || !UUID.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("ack_announcement", { p_token: token, p_id: id });
  revalidatePath(`/v/${token}`);
}

/** Velinin sayfası: giriş istemez, bağlantı tahmin edilemez ve büro tarafından yenilenebilir. */
export default async function VeliSayfasi({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_child", { p_token: token });
  if (!data) notFound();
  const c = data as Pub, t = today();
  const now = c.days.find((d) => d.date === t), past = c.days.filter((d) => d.date < t);
  const dues = spread(c.dues, Number(c.paid)).filter((d) => d.left > 0);
  const left = dues.reduce((a, d) => a + d.left, 0);
  return (
    <div className="auth" style={{ maxWidth: 680, margin: "4vh auto" }}>
      <p className="muted" style={{ margin: 0 }}>{c.school}</p>
      <h1>{c.name}</h1>
      <p className="muted">{[c.class, c.teacher].filter(Boolean).join(" · ")}{c.school_phone && <> · Okul: <a href={`tel:${c.school_phone.replace(/[^0-9+]/g, "")}`}>{c.school_phone}</a></>}</p>
      <div className="note" style={{ fontSize: 16 }}>
        <b>Bugün: {now ? ATT[now.status][0] : "Yoklama henüz alınmadı"}</b>
        {now && dayParts(now).map((x) => <div key={x}>{x}</div>)}
        {now?.note && <p className="pre" style={{ margin: "8px 0 0" }}>{now.note}</p>}
      </div>
      <h3 style={{ margin: "20px 0 0" }}>Duyurular</h3>
      {c.announcements.map((a) => (
        <div key={a.id} className="ann">
          <b>{a.title}</b> <span className="muted">· {fdate(localDate(a.created_at))}{a.event_date ? ` · Etkinlik: ${fdate(a.event_date, true)}` : ""}</span>
          <p className="pre" style={{ margin: "6px 0 8px" }}>{a.body}</p>
          {a.read ? <span className="tag g">Okudun</span> : <form action={ack}><input type="hidden" name="token" value={token} /><input type="hidden" name="id" value={a.id} /><button className="ghost">Okudum</button></form>}
        </div>
      ))}
      {!c.announcements.length && <p className="muted">Duyuru yok.</p>}
      <h3 style={{ margin: "20px 0 4px" }}>Aidat</h3>
      {dues.length ? (
        <>
          <p style={{ margin: "0 0 4px" }}>Kalan ödemen <b>{tl(left)}</b></p>
          <ul className="list">
            {dues.map((d, i) => <li key={i}><span>{d.kind === "aidat" ? `${monthName(d.period)} aidatı` : d.note} <span className="muted">· son gün {fdate(d.due_date)}</span></span><span><b>{tl(d.left)}</b> <span className={`tag ${d.state[1]}`}>{d.due_date < t ? "Gecikti" : "Bekliyor"}</span></span></li>)}
          </ul>
        </>
      ) : <p className="muted">Ödenmemiş borcun yok.</p>}
      <h3 style={{ margin: "20px 0 4px" }}>Son iki hafta</h3>
      <ul className="list">
        {past.map((d) => <li key={d.date}><span>{fdate(d.date, true)} <span className="muted">{[...dayParts(d), d.note].filter(Boolean).map((x) => `· ${x}`).join(" ")}</span></span><span className={`tag ${ATT[d.status][1]}`}>{ATT[d.status][0]}</span></li>)}
        {!past.length && <li className="muted">Geçmiş kayıt yok.</li>}
      </ul>
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>Bu sayfa sana özeldir, bağlantıyı paylaşma. · <Link href="/yasal/veli">Aydınlatma metni</Link></p>
    </div>
  );
}
