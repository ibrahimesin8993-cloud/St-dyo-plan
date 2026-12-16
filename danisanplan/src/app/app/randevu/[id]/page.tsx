import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClinic } from "@/lib/clinic";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { addNote, deleteAppointment, moveAppointment } from "../../actions";
import Flash from "../../Flash";
import { StatusButtons, StatusTag, WaButton, reminderText, type Appt } from "../../parts";

export default async function Randevu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, clinic, expert } = await requireClinic();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: c }, { data: notes }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", a.client_id).single(),
    expert ? supabase.from("session_notes").select("*").eq("appointment_id", id).order("created_at") : Promise.resolve({ data: [] }),
  ]);
  const here = `/app/randevu/${id}`;
  const d = localDate(a.starts_at);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?w=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}>{c?.name}</h2>
          <p style={{ margin: "4px 0 12px" }}>
            {fdate(d, true)} · {localTime(a.starts_at)}–{localTime(a.ends_at)} · {a.title} · {tl(a.price)} <StatusTag status={a.status} />
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons a={a as Appt} back={here} />
            <WaButton phone={c?.phone} text={reminderText(clinic.name, c?.name ?? "", a as Appt)} label="WhatsApp hatırlatma" />
            <Link className="btn ghost" href={`/app/danisanlar/${a.client_id}`}>Danışan kartı</Link>
          </div>
        </div>
        <div className="box">
          <h2>Tarihi veya ücreti değiştir</h2>
          <form action={moveAppointment} className="grid">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="back" value={here} />
            <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
            <label>Saat<input type="time" name="time" defaultValue={localTime(a.starts_at)} step={300} required /></label>
            <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={Number(a.price)} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      {expert && (
        <div className="box notes">
          <h2>Seans notu <span className="lock">🔒 yalnızca uzman görür</span></h2>
          {(notes ?? []).map((n) => (
            <article key={n.id}><small>{new Date(n.created_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}</small>{n.body}</article>
          ))}
          <form action={addNote} style={{ marginTop: 10 }}>
            <input type="hidden" name="client_id" value={a.client_id} />
            <input type="hidden" name="appointment_id" value={a.id} />
            <input type="hidden" name="back" value={here} />
            <label>Yeni not<textarea name="body" required placeholder="Görüşmede konuşulanlar, plan, ödevler..." /></label>
            <button>Notu kaydet</button>
          </form>
        </div>
      )}
      <form action={deleteAppointment}>
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="back" value={`/app/takvim?w=${d}`} />
        <button className="danger">Randevuyu sil</button>
      </form>
    </>
  );
}
