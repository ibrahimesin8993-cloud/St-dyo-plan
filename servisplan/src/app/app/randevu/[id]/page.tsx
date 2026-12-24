import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop, bayName } from "@/lib/shop";
import { fdate, localDate, localTime, tl } from "@/lib/util";
import { deleteAppointment, linkVehicle, moveAppointment, openWorkOrder } from "../../actions";
import Flash from "../../Flash";
import { Plate, StatusButtons, StatusTag, WaButton, reminderText, type Appt } from "../../parts";

export default async function Randevu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, shop } = await requireShop();
  const { data: a } = await supabase.from("appointments").select("*").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: c }, { data: v }, { data: wo }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", a.client_id).single(),
    a.vehicle_id ? supabase.from("vehicles").select("*").eq("id", a.vehicle_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("work_orders").select("id,no,status").eq("appointment_id", id).maybeSingle(),
  ]);
  const here = `/app/randevu/${id}`;
  const d = localDate(a.starts_at);
  const bn = bayName(shop.kind);
  return (
    <>
      <Flash m={m} />
      <p><Link href={`/app/takvim?w=${d}`}>← Takvim</Link></p>
      <div className="grid2">
        <div className="box">
          <div className="row" style={{ marginBottom: 4 }}>
            <h2 style={{ fontSize: 24, margin: 0 }}>{c?.name}</h2>
            <Plate p={v?.plate ?? a.plate} id={v?.id} big />
          </div>
          {v && <p className="muted" style={{ margin: 0 }}>{[v.brand, v.model, v.year].filter(Boolean).join(" ")}</p>}
          <p style={{ margin: "4px 0 12px" }}>
            {fdate(d, true)} · {localTime(a.starts_at)}–{localTime(a.ends_at)} · {a.title} · {tl(a.price)}
            {shop.bays > 1 && <> · {bn} {a.bay}</>} <StatusTag status={a.status} />
          </p>
          <div className="btns" style={{ alignItems: "center" }}>
            <StatusButtons a={a as Appt} back={here} />
            <WaButton phone={c?.phone} text={reminderText(shop.name, c?.name ?? "", a as Appt, v?.plate)} label="WhatsApp hatırlatma" />
            <Link className="btn ghost" href={`/app/musteriler/${a.client_id}`}>Müşteri kartı</Link>
          </div>
        </div>
        <div className="box">
          <h2>İş emri</h2>
          {wo ? (
            <p><Link className="btn" href={`/app/is-emirleri/${wo.id}`}>İş emri #{wo.no}&apos;e git</Link></p>
          ) : v ? (
            <form action={openWorkOrder} className="grid">
              <input type="hidden" name="appointment_id" value={a.id} />
              <input type="hidden" name="vehicle_id" value={v.id} />
              <input type="hidden" name="back" value={here} />
              <label>Geliş km<input name="km_in" inputMode="numeric" placeholder={v.km ? String(v.km) : "ör. 61000"} /></label>
              <label style={{ gridColumn: "span 2" }}>Müşteri şikâyeti / talep<input name="complaint" defaultValue={a.title} /></label>
              <button>Araç geldi, iş emri aç</button>
            </form>
          ) : (
            <>
              {a.plate && <p className="note">Online talepteki plaka ({a.plate}) başka bir müşterinin kartında kayıtlı olduğu için otomatik bağlanmadı. Kontrol edip aşağıdan bağla.</p>}
              <form action={linkVehicle} className="grid">
                <input type="hidden" name="id" value={a.id} />
                <label>Plaka<input name="plate" defaultValue={a.plate ?? ""} required placeholder="34 ABC 123" /></label>
                <label>Marka<input name="brand" /></label>
                <label>Model<input name="model" /></label>
                <button className="ghost">Aracı bağla</button>
              </form>
            </>
          )}
        </div>
        <div className="box">
          <h2>Tarihi, {bn.toLocaleLowerCase("tr-TR")} veya ücreti değiştir</h2>
          <form action={moveAppointment} className="grid">
            <input type="hidden" name="id" value={a.id} />
            <input type="hidden" name="back" value={here} />
            <label>Tarih<input type="date" name="date" defaultValue={d} required /></label>
            <label>Saat<input type="time" name="time" defaultValue={localTime(a.starts_at)} step={300} required /></label>
            {shop.bays > 1 && (
              <label>{bn}
                <select name="bay" defaultValue={String(a.bay)}>
                  <option value="0">İlk boş olan</option>
                  {Array.from({ length: shop.bays }, (_, i) => <option key={i} value={i + 1}>{bn} {i + 1}</option>)}
                </select>
              </label>
            )}
            <label>Ücret (₺)<input type="number" name="price" min={0} defaultValue={Number(a.price)} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      <form action={deleteAppointment}>
        <input type="hidden" name="id" value={a.id} />
        <input type="hidden" name="back" value={`/app/takvim?w=${d}`} />
        <button className="danger">Randevuyu sil</button>
      </form>
    </>
  );
}
