import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStudio } from "@/lib/studio";
import { fdate, tl, today } from "@/lib/util";
import { addPayment, deleteMember, sellPlan, updateMember } from "../../actions";
import Flash from "../../Flash";

export default async function Uye({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase } = await requireStudio();
  const [{ data: m }, { data: ms }, { data: pays }, { data: bs }, { data: plans }, { data: classes }] = await Promise.all([
    supabase.from("members").select("*").eq("id", id).maybeSingle(),
    supabase.from("membership_summary").select("*").eq("member_id", id).order("start_date", { ascending: false }),
    supabase.from("payments").select("*").eq("member_id", id).order("date", { ascending: false }),
    supabase.from("bookings").select("id,class_id,date").eq("member_id", id).eq("status", "ok").order("date", { ascending: false }).limit(10),
    supabase.from("plans").select("*").eq("active", true).order("price"),
    supabase.from("classes").select("id,title"),
  ]);
  if (!m) notFound();
  const title = new Map((classes ?? []).map((c) => [c.id, c.title]));
  const here = `/app/uyeler/${id}`;
  const cur = (ms ?? []).find((x) => x.end_date >= today());
  const due = cur ? Math.max(0, Number(cur.price) - Number(cur.paid)) : 0;
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/uyeler">← Üyeler</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 26 }}>{m.name}</h2>
          <form action={updateMember}>
            <input type="hidden" name="id" value={m.id} />
            <label>Ad soyad<input name="name" defaultValue={m.name} required /></label>
            <label>Telefon<input name="phone" defaultValue={m.phone ?? ""} /></label>
            <label>Not<input name="note" defaultValue={m.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
        <div className="box">
          <h2>Paket sat</h2>
          {plans?.length ? (
            <form action={sellPlan}>
              <input type="hidden" name="member_id" value={m.id} />
              <input type="hidden" name="back" value={here} />
              <label>Paket<select name="plan_id">{plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {tl(p.price)}</option>)}</select></label>
              <label>Başlangıç<input type="date" name="start" defaultValue={today()} /></label>
              <label>Şimdi alınan ödeme (₺)<input type="number" name="amount" min={0} placeholder="0 = sonra ödenecek" /></label>
              <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
              <button>Paketi sat</button>
            </form>
          ) : <p className="muted">Önce <Link href="/app/paketler">Paketler</Link> sayfasından paket tanımla.</p>}
        </div>
        <div className="box">
          <h2>Ödeme al</h2>
          <form action={addPayment}>
            <input type="hidden" name="member_id" value={m.id} />
            <input type="hidden" name="back" value={here} />
            <label>Paket<select name="membership_id" defaultValue={cur?.id ?? ""}><option value="">Pakete bağlı değil</option>{(ms ?? []).map((x) => <option key={x.id} value={x.id}>{x.name} · kalan borç {tl(Math.max(0, Number(x.price) - Number(x.paid)))}</option>)}</select></label>
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={due || undefined} /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <button>Ödemeyi kaydet</button>
          </form>
        </div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Paketler</h2>
          <ul className="list">
            {(ms ?? []).map((x) => (
              <li key={x.id}><span>{x.name} <span className="muted">{fdate(x.start_date)} – {fdate(x.end_date)}</span></span><span className="tag">{x.credits - x.used}/{x.credits} kaldı · {tl(x.paid)}/{tl(x.price)}</span></li>
            ))}
            {!ms?.length && <li className="muted">Paket yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Son dersler</h2>
          <ul className="list">
            {(bs ?? []).map((b) => <li key={b.id}><span>{fdate(b.date)} · {title.get(b.class_id) ?? "Ders"}</span></li>)}
            {!bs?.length && <li className="muted">Henüz ders yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <ul className="list">
            {(pays ?? []).map((p) => <li key={p.id}><span>{fdate(p.date)} · {p.method}</span><b>{tl(p.amount)}</b></li>)}
            {!pays?.length && <li className="muted">Ödeme yok</li>}
          </ul>
        </div>
      </div>
      <form action={deleteMember}>
        <input type="hidden" name="id" value={m.id} />
        <button className="danger">Üyeyi ve tüm kayıtlarını sil</button>
      </form>
    </>
  );
}
