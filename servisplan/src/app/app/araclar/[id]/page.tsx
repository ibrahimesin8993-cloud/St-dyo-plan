import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop } from "@/lib/shop";
import { FUELS, fdate, fdateY, km, localDate, localTime, tl } from "@/lib/util";
import { deleteVehicle, openWorkOrder, updateVehicle } from "../../actions";
import Flash from "../../Flash";
import { Plate, StatusTag, WaButton, WoTag, maintenanceText } from "../../parts";

export default async function Arac({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { id } = await params;
  const { m } = await searchParams;
  const { supabase, shop } = await requireShop();
  const { data: v } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  if (!v) notFound();
  const [{ data: c }, { data: orders }, { data: appts }, { data: due }] = await Promise.all([
    supabase.from("clients").select("id,name,phone").eq("id", v.client_id).single(),
    supabase.from("work_order_totals").select("*").eq("vehicle_id", id).order("no", { ascending: false }),
    supabase.from("appointments").select("*").eq("vehicle_id", id).order("starts_at", { ascending: false }).limit(20),
    supabase.from("maintenance_due").select("*").eq("vehicle_id", id).maybeSingle(),
  ]);
  const here = `/app/araclar/${id}`;
  const open = (orders ?? []).find((o) => o.status !== "teslim" && o.status !== "iptal");
  return (
    <>
      <Flash m={m} />
      <p><Link href="/app/araclar">← Araçlar</Link></p>
      <div className="row">
        <div>
          <Plate p={v.plate} big />
          <h1 style={{ fontSize: 26, marginTop: 8 }}>{[v.brand, v.model, v.year].filter(Boolean).join(" ") || "Araç"}</h1>
          <p className="muted" style={{ margin: 0 }}>Sahibi: <Link href={`/app/musteriler/${v.client_id}`}>{c?.name}</Link>{c?.phone && ` · ${c.phone}`}</p>
        </div>
        <div className="btns">
          {open ? <Link className="btn" href={`/app/is-emirleri/${open.id}`}>Açık iş emri #{open.no}</Link> : null}
          <Link className="btn ghost" href={`/app/takvim?p=${v.plate}`}>+ Randevu</Link>
        </div>
      </div>
      <div className="kpis">
        <div className="kpi"><span>Kilometre</span><b>{v.km != null ? Number(v.km).toLocaleString("tr-TR") : "–"}</b></div>
        <div className="kpi"><span>Servis kaydı</span><b>{(orders ?? []).filter((o) => o.status === "teslim").length}</b></div>
        <div className="kpi"><span>Toplam harcama</span><b>{tl((orders ?? []).filter((o) => o.status === "teslim").reduce((a, o) => a + Number(o.total), 0))}</b></div>
        <div className="kpi"><span>Sonraki bakım</span><b style={{ fontSize: 20 }}>{due?.next_date ? fdateY(due.next_date) : due?.next_km ? km(due.next_km) : "–"}</b></div>
      </div>
      <div className="grid2">
        <div className="box">
          <h2>Servis geçmişi</h2>
          {!open && (
            <form action={openWorkOrder} className="grid" style={{ marginBottom: 10 }}>
              <input type="hidden" name="vehicle_id" value={id} />
              <input type="hidden" name="back" value={here} />
              <label>Geliş km<input name="km_in" inputMode="numeric" placeholder={v.km ? String(v.km) : ""} /></label>
              <label>Şikâyet / talep<input name="complaint" placeholder="Periyodik bakım" /></label>
              <button>İş emri aç</button>
            </form>
          )}
          <ul className="list">
            {(orders ?? []).map((o) => (
              <li key={o.id}>
                <Link href={`/app/is-emirleri/${o.id}`}>#{o.no} · {fdate(localDate(o.opened_at))}</Link>
                <span>{tl(o.total)} <WoTag status={o.status} /></span>
              </li>
            ))}
            {!orders?.length && <li className="muted">Henüz iş emri yok</li>}
          </ul>
          {due && (due.next_date || due.next_km) && (
            <div className="btns" style={{ marginTop: 12, alignItems: "center" }}>
              <span className="muted">Bakım hatırlatması{due.reminded_at ? " gönderildi" : ""}:</span>
              <WaButton phone={c?.phone} text={maintenanceText(shop.name, c?.name ?? "", v.plate, due.next_date, due.next_km)} label="WhatsApp" />
            </div>
          )}
        </div>
        <div className="box">
          <h2>Randevular</h2>
          <ul className="list">
            {(appts ?? []).map((a) => (
              <li key={a.id}>
                <Link href={`/app/randevu/${a.id}`}>{fdate(localDate(a.starts_at))} {localTime(a.starts_at)} · {a.title}</Link>
                <StatusTag status={a.status} />
              </li>
            ))}
            {!appts?.length && <li className="muted">Randevu yok</li>}
          </ul>
        </div>
        <div className="box">
          <h2>Araç bilgileri</h2>
          <form action={updateVehicle}>
            <input type="hidden" name="id" value={id} />
            <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
              <label>Plaka<input name="plate" defaultValue={v.plate} required /></label>
              <label>Marka<input name="brand" defaultValue={v.brand ?? ""} /></label>
              <label>Model<input name="model" defaultValue={v.model ?? ""} /></label>
              <label>Model yılı<input name="year" inputMode="numeric" defaultValue={v.year ?? ""} /></label>
              <label>Yakıt<select name="fuel" defaultValue={v.fuel ?? ""}><option value="">–</option>{Object.entries(FUELS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></label>
              <label>Kilometre<input name="km" inputMode="numeric" defaultValue={v.km ?? ""} /></label>
            </div>
            <label>Şasi no (VIN)<input name="vin" maxLength={17} defaultValue={v.vin ?? ""} /></label>
            <label>Lastik oteli (depodaki lastikler)<input name="tire_hotel" defaultValue={v.tire_hotel ?? ""} placeholder="4 adet 205/55 R16 kış lastiği, raf B3" /></label>
            <label>Not<input name="note" defaultValue={v.note ?? ""} /></label>
            <button className="ghost">Kaydet</button>
          </form>
        </div>
      </div>
      <form action={deleteVehicle} className="btns" style={{ alignItems: "end" }}>
        <input type="hidden" name="id" value={id} />
        <label style={{ margin: 0 }}>Onay için SİL yaz<input name="confirm" autoComplete="off" style={{ width: 140 }} /></label>
        <button className="danger">Aracı ve iş emirlerini sil</button>
      </form>
    </>
  );
}
