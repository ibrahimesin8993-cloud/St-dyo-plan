import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCenter } from "@/lib/center";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { deleteAppointment, moveAppointment } from "../../actions";
import Flash from "../../Flash";
import { NoteForm, NoteView, type Note } from "../../notes";
import { StatusButtons, StatusTag, WaButton, reminderText, type Appt } from "../../parts";

export default async function Randevu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, center, expert } = await requireCenter();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const none = Promise.resolve({ data: null });
  const [{ data: c }, { data: rooms }, { data: notes }, { data: pkg }, { data: pkAppts }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", a.customer_id).single(),
    supabase.from("rooms").select("*").order("created_at"),
    expert ? supabase.from("treatment_notes").select("*").eq("appointment_id", id).order("created_at") : none,
    a.package_id ? supabase.from("packages").select("*").eq("id", a.package_id).maybeSingle() : none,
    a.package_id ? supabase.from("appointments").select("id,starts_at,status").eq("package_id", a.package_id).in("status", ["planli", "geldi", "talep"]) : none,
  ]);
  // Paketin kaçıncı seansı: bu randevudan önceki geldi/planlı seanslar + 1
  const session = pkg && pkAppts ? { no: pkAppts.filter((x) => x.starts_at < a.starts_at).length + 1, total: pkg.total_sessions as number } : undefined;
  const here = `/app/randevu/${id}`;
  const d = localDate(a.starts_at);
  const room = (rooms ?? []).find((r) => r.id === a.room_id);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?w=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}>{c?.name}</h2>
          <p style={{ margin: "4px 0 12px" }}>
            {fdate(d, true)} · {localTime(a.starts_at)}–{localTime(a.ends_at)} · {a.title} · {room?.name}
            {" · "}{a.package_id ? (session ? `paket ${session.no}/${session.total}. seans` : "paket seansı") : tl(a.price)} <StatusTag status={a.status} />
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons a={a as Appt} back={here} />
            <WaButton phone={c?.phone} text={reminderText(center.name, c?.name ?? "", a as Appt, session)} label="WhatsApp hatırlatma" />
            <Link className="btn ghost" href={`/app/musteriler/${a.customer_id}`}>Müşteri kartı</Link>
          </div>
        </div>
        <div className="box">
          <h2>Tarih, oda veya ücreti değiştir</h2>
          <form action={moveAppointment} className="grid">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="back" value={here} />
            <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
            <label>Saat<input type="time" name="time" defaultValue={localTime(a.starts_at)} step={300} required /></label>
            <label>Oda / cihaz
              <select name="room_id" defaultValue={a.room_id}>
                {(rooms ?? []).filter((r) => r.active || r.id === a.room_id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
            {!a.package_id && <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={Number(a.price)} /></label>}
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      {expert && (
        <div className="box notes">
          <h2>Uygulama notu <span className="lock">🔒 yalnızca uzman görür</span></h2>
          {((notes ?? []) as Note[]).map((n) => <NoteView key={n.id} n={n} back={here} />)}
          <div style={{ marginTop: 10 }}><NoteForm customerId={a.customer_id} appointmentId={a.id} back={here} /></div>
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
