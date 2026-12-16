import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClinic, showMeasurements } from "@/lib/clinic";
import { age, fdate, localDate, localTime, tl, today } from "@/lib/util";
import { addMeasurement, addNote, addPayment, deleteClient, deleteMeasurement, deleteNote, deletePayment, updateClient } from "../../actions";
import Flash from "../../Flash";
import { StatusTag, WaButton } from "../../parts";

type M = { id: string; date: string; weight: number | null; waist: number | null; fat: number | null; note: string | null };

function Chart({ rows }: { rows: M[] }) {
  const pts = rows.filter((r) => r.weight != null);
  if (pts.length < 2) return null;
  const w = pts.map((r) => Number(r.weight));
  const min = Math.min(...w) - 1, max = Math.max(...w) + 1;
  const W = 600, H = 120, P = 8;
  const x = (i: number) => P + (i * (W - 2 * P)) / (pts.length - 1);
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const d = w.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const diff = w[w.length - 1] - w[0];
  return (
    <figure style={{ margin: "0 0 12px" }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="spark" role="img" aria-label="Kilo grafiği">
        <path d={d} fill="none" stroke="var(--plum)" strokeWidth={2.5} strokeLinejoin="round" />
        {w.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill="var(--acc)"><title>{fdate(pts[i].date)}: {v} kg</title></circle>)}
      </svg>
      <figcaption className="muted">
        {w[0].toLocaleString("tr-TR")} → {w[w.length - 1].toLocaleString("tr-TR")} kg ·{" "}
        <b style={{ color: diff <= 0 ? "var(--ok)" : "var(--bad)" }}>{diff > 0 ? "+" : ""}{diff.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} kg</b>
      </figcaption>
    </figure>
  );
}

export default async function Danisan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m: msg } = await searchParams;
  const { supabase, clinic, expert } = await requireClinic();
  const empty = Promise.resolve({ data: [] as never[] });
  const [{ data: c }, { data: appts }, { data: pays }, { data: notes }, { data: ms }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase.from("appointments").select("*").eq("client_id", id).order("starts_at", { ascending: false }),
    supabase.from("payments").select("*").eq("client_id", id).order("date", { ascending: false }),
    expert ? supabase.from("session_notes").select("*").eq("client_id", id).order("created_at", { ascending: false }) : empty,
    expert ? supabase.from("measurements").select("*").eq("client_id", id).order("date") : empty,
  ]);
  if (!c) notFound();
  const here = `/app/danisanlar/${id}`;
  const list = appts ?? [];
  const charged = list.filter((a) => a.status === "geldi").reduce((s, a) => s + Number(a.price), 0);
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const bal = charged - paid;
  const a = age(c.birth_date);
  const showM = expert && showMeasurements(clinic.profession);
  return (
    <>
      <Flash m={msg} />
      <p><Link href="/app/danisanlar">← Danışanlar</Link></p>
      <div className="row">
        <h1 style={{ fontSize: 28 }}>{c.name}{a != null && <span className="muted" style={{ fontSize: 18 }}> · {a} yaş</span>}</h1>
        <div className="btns">
          <Link className="btn" href={`/app/takvim?c=${id}`}>+ Randevu ver</Link>
          <WaButton phone={c.phone} text={`Merhaba ${c.name.split(" ")[0]}, `} label="WhatsApp yaz" />
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Görüşme</span><b>{list.filter((x) => x.status === "geldi").length}</b></div>
        <div className="kpi"><span>Gelmedi</span><b>{list.filter((x) => x.status === "gelmedi").length}</b></div>
        <div className="kpi"><span>Toplam ödenen</span><b>{tl(paid)}</b></div>
        <div className="kpi"><span>{bal >= 0 ? "Borç" : "Avans"}</span><b style={{ color: bal > 0 ? "var(--bad)" : undefined }}>{tl(Math.abs(bal))}</b></div>
      </div>
      <div className="grid2">
        {expert && (
          <div className="box notes">
            <h2>Seans notları <span className="lock">🔒 yalnızca uzman görür</span></h2>
            <form action={addNote}>
              <input type="hidden" name="client_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Yeni not<textarea name="body" required placeholder="Görüşme notu, plan, öneriler..." /></label>
              <button>Notu kaydet</button>
            </form>
            {(notes ?? []).map((n: { id: string; created_at: string; body: string }) => (
              <article key={n.id}>
                <small>
                  {new Date(n.created_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" })}
                  <form action={deleteNote} className="inline"><input type="hidden" name="id" value={n.id} /><input type="hidden" name="back" value={here} /><button className="danger" style={{ minHeight: 0, padding: "0 6px", fontSize: 12 }}>sil</button></form>
                </small>
                {n.body}
              </article>
            ))}
          </div>
        )}
        {showM && (
          <div className="box">
            <h2>Ölçümler <span className="lock">🔒</span></h2>
            <Chart rows={(ms ?? []) as M[]} />
            <form action={addMeasurement} className="grid">
              <input type="hidden" name="client_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
              <label>Kilo (kg)<input name="weight" inputMode="decimal" placeholder="72,5" /></label>
              <label>Bel (cm)<input name="waist" inputMode="decimal" /></label>
              <label>Yağ (%)<input name="fat" inputMode="decimal" /></label>
              <button className="ghost">Ekle</button>
            </form>
            <div className="scroll">
              <table style={{ marginTop: 10 }}>
                <thead><tr><th>Tarih</th><th>Kilo</th><th>Bel</th><th>Yağ</th><th></th></tr></thead>
                <tbody>
                  {[...((ms ?? []) as M[])].reverse().map((r) => (
                    <tr key={r.id}>
                      <td>{fdate(r.date)}</td><td>{r.weight ?? "–"}</td><td>{r.waist ?? "–"}</td><td>{r.fat != null ? "%" + r.fat : "–"}</td>
                      <td><form action={deleteMeasurement}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="box">
          <h2>Randevular</h2>
          <ul className="list">
            {list.map((x) => (
              <li key={x.id}>
                <Link href={`/app/randevu/${x.id}`}>{fdate(localDate(x.starts_at))} {localTime(x.starts_at)} · {x.title}</Link>
                <span>{tl(x.price)} <StatusTag status={x.status} /></span>
              </li>
            ))}
            {!list.length && <li className="muted">Henüz randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Ödemeler</h2>
          <form action={addPayment} className="grid">
            <input type="hidden" name="client_id" value={id} />
            <input type="hidden" name="back" value={here} />
            <label>Tutar (₺)<input type="number" name="amount" min={1} required defaultValue={bal > 0 ? bal : undefined} /></label>
            <label>Yöntem<select name="method"><option>Kart</option><option>Nakit</option><option>Havale</option></select></label>
            <label>Tarih<input type="date" name="date" defaultValue={today()} /></label>
            <button>Ödeme al</button>
          </form>
          <ul className="list" style={{ marginTop: 10 }}>
            {(pays ?? []).map((p) => (
              <li key={p.id}>
                <span>{fdate(p.date)} · {p.method}</span>
                <span><b>{tl(p.amount)}</b>
                  <form action={deletePayment} className="inline"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="back" value={here} /><button className="danger">sil</button></form>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="box">
          <h2>Bilgiler</h2>
          <form action={updateClient}>
            <input type="hidden" name="id" value={id} />
            <label>Ad soyad<input name="name" defaultValue={c.name} required /></label>
            <label>Telefon<input name="phone" type="tel" defaultValue={c.phone ?? ""} /></label>
            <label>E-posta<input name="email" type="email" defaultValue={c.email ?? ""} /></label>
            <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={c.birth_date ?? ""} /></label>
            <label>İdari not<input name="note" defaultValue={c.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
          <p className="muted" style={{ marginTop: 12 }}>
            Açık rıza: {c.consent_at ? new Date(c.consent_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }) : "kayıtlı değil"}
            {c.source === "online" && " (online randevu formundan)"}
          </p>
        </div>
      </div>
      <div className="box">
        <h2>KVKK işlemleri</h2>
        <p className="muted">Danışan verilerini isterse kendisine verebilir (m.11) veya silme talebinde tamamen silebilirsin.</p>
        <div className="btns" style={{ alignItems: "end" }}>
          <a className="btn ghost" href={`${here}/disa-aktar`}>Tüm verilerini indir (JSON)</a>
          <form action={deleteClient} className="btns" style={{ alignItems: "end" }}>
            <input type="hidden" name="id" value={id} />
            <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
            <button className="danger">Danışanı ve tüm kayıtlarını kalıcı sil</button>
          </form>
        </div>
      </div>
    </>
  );
}
