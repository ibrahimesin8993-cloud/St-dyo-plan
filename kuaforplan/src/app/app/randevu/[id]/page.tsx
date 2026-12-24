import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSalon } from "@/lib/salon";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { deleteAppointment, moveAppointment } from "../../actions";
import Flash from "../../Flash";
import { StatusButtons, StatusTag, WaButton, reminderText, type Appt } from "../../parts";

export default async function Randevu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, salon } = await requireSalon();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: c }, { data: staff }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", a.customer_id).single(),
    supabase.from("staff").select("id,name,active").order("created_at"),
  ]);
  const here = `/app/randevu/${id}`;
  const d = localDate(a.starts_at);
  const who = (staff ?? []).find((p) => p.id === a.staff_id)?.name;
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?d=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}>{c?.name}</h2>
          <p style={{ margin: "4px 0 12px" }}>
            {fdate(d, true)} · {localTime(a.starts_at)}–{localTime(a.ends_at)} · {a.title} · {who} · {a.reward ? "sadakat hediyesi" : tl(a.price)} <StatusTag status={a.status} />
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons a={a as Appt} back={here} />
            <WaButton phone={c?.phone} text={reminderText(salon.name, c?.name ?? "", a as Appt, who)} label="WhatsApp hatırlatma" />
            <Link className="btn ghost" href={`/app/musteriler/${a.customer_id}`}>Müşteri kartı</Link>
          </div>
        </div>
        <div className="box">
          <h2>Saat, personel veya ücreti değiştir</h2>
          <form action={moveAppointment} className="grid">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="back" value={here} />
            <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
            <label>Saat<input type="time" name="time" defaultValue={localTime(a.starts_at)} step={300} required /></label>
            <label>Personel
              <select name="staff_id" defaultValue={a.staff_id}>
                {(staff ?? []).filter((p) => p.active || p.id === a.staff_id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={Number(a.price)} /></label>
            {salon.loyalty_every > 0 && <label className="check"><input type="checkbox" name="reward" defaultChecked={a.reward} /><span>Sadakat hediyesi</span></label>}
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      <form action={deleteAppointment}>
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="back" value={`/app/takvim?d=${d}`} />
        <button className="danger">Randevuyu sil</button>
      </form>
    </>
  );
}
