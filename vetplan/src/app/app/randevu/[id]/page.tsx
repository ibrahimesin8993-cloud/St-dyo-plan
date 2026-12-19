import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClinic, SPECIES_ICON } from "@/lib/clinic";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { addExam, deleteAppointment, moveAppointment } from "../../actions";
import Flash from "../../Flash";
import { StatusButtons, StatusTag, WaButton, reminderText, type Appt } from "../../parts";

export default async function Randevu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, clinic, vet } = await requireClinic();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: c }, { data: pet }, { data: exams }, { data: svc }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", a.client_id).single(),
    a.pet_id ? supabase.from("pets").select("id,name,species,note").eq("id", a.pet_id).maybeSingle() : Promise.resolve({ data: null }),
    vet ? supabase.from("exam_notes").select("*").eq("appointment_id", id).order("created_at") : Promise.resolve({ data: [] }),
    a.service_id ? supabase.from("services").select("vaccine_days").eq("id", a.service_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const here = `/app/randevu/${id}`;
  const d = localDate(a.starts_at);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?w=${d}`}>← Takvim</Link></p>
      {pet?.note && <div className="note warn">⚠ {pet.name}: {pet.note}</div>}
      <div className="grid2">
        <div className="box">
          <h2 style={{ fontSize: 24 }}>
            {pet ? <Link href={`/app/hayvanlar/${pet.id}`}>{SPECIES_ICON[pet.species]} {pet.name}</Link> : "Hayvan"}{" "}
            <span className="muted" style={{ fontSize: 16 }}>· <Link href={`/app/sahipler/${a.client_id}`}>{c?.name}</Link></span>
          </h2>
          <p style={{ margin: "4px 0 12px" }}>
            {fdate(d, true)} · {localTime(a.starts_at)}–{localTime(a.ends_at)} · {a.title}{a.lane === "kuafor" ? " (kuaför)" : ""} · {tl(a.price)} <StatusTag status={a.status} />
          </p>
          {svc?.vaccine_days && a.status !== "geldi" && <p className="muted">Bu bir aşı hizmeti: &quot;Geldi&quot; işaretlenince aşı karnesine yazılır ve sonraki doz {svc.vaccine_days} gün sonraya planlanır.</p>}
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons a={a as Appt} back={here} />
            <WaButton phone={c?.phone} text={reminderText(clinic.name, c?.name ?? "", a as Appt, pet?.name)} label="WhatsApp hatırlatma" />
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
      {vet && pet && a.lane === "hekim" && (
        <div className="box notes">
          <h2>Bu randevunun muayene notu <span className="lock">🔒 yalnızca hekim görür</span></h2>
          {(exams ?? []).map((e) => (
            <article key={e.id}>
              <small>{fdate(e.date)}{e.weight != null ? ` · ${e.weight} kg` : ""}{e.temperature != null ? ` · ${e.temperature} °C` : ""}</small>
              {e.complaint && <p><b>Şikâyet:</b> {e.complaint}</p>}
              {e.findings && <p><b>Bulgular:</b> {e.findings}</p>}
              {e.diagnosis && <p><b>Tanı:</b> {e.diagnosis}</p>}
              {e.treatment && <p><b>Tedavi:</b> {e.treatment}</p>}
            </article>
          ))}
          <form action={addExam} style={{ marginTop: 10 }}>
            <input type="hidden" name="pet_id" value={pet.id} />
            <input type="hidden" name="appointment_id" value={a.id} />
            <input type="hidden" name="date" value={d} />
            <input type="hidden" name="back" value={here} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 10 }}>
              <label>Kilo (kg)<input name="weight" inputMode="decimal" /></label>
              <label>Ateş (°C)<input name="temperature" inputMode="decimal" /></label>
            </div>
            <label>Şikâyet / anamnez<textarea name="complaint" /></label>
            <label>Bulgular<textarea name="findings" /></label>
            <label>Tanı<input name="diagnosis" /></label>
            <label>Tedavi / reçete<textarea name="treatment" /></label>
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
