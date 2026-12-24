"use client";
import { useState } from "react";

type Svc = { id: string; name: string; minutes: number; price: number; room_id: string | null };
type Pk = { id: string; customer_id: string; service_id: string | null; name: string; left: number };

export default function NewAppointment(props: {
  action: (f: FormData) => void; back: string; customers: { id: string; name: string }[]; services: Svc[];
  rooms: { id: string; name: string }[]; packages: Pk[]; date: string; time: string; customerId: string; roomId: string;
}) {
  const [customer, setCustomer] = useState(props.customerId);
  const [svc, setSvc] = useState(props.services[0]?.id ?? "");
  const [pkg, setPkg] = useState("");
  const s = props.services.find((x) => x.id === svc);
  const pkgs = props.packages.filter((p) => p.customer_id === customer);
  const room = props.roomId || s?.room_id || props.rooms[0]?.id || "";
  const pickPkg = (id: string) => {
    setPkg(id);
    const p = pkgs.find((x) => x.id === id);
    if (p?.service_id && props.services.some((x) => x.id === p.service_id)) setSvc(p.service_id);
  };
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Müşteri
          <select name="customer_id" value={customer} onChange={(e) => { setCustomer(e.target.value); setPkg(""); }}>
            <option value="">+ Yeni müşteri</option>
            {props.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!customer && <label>Yeni müşteri adı<input name="new_name" required placeholder="Ad Soyad" /></label>}
        {!customer && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        {pkgs.length > 0 && (
          <label>Paketten düş
            <select name="package_id" value={pkg} onChange={(e) => pickPkg(e.target.value)}>
              <option value="">Paketsiz (tek seans)</option>
              {pkgs.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.left} seans kaldı</option>)}
            </select>
          </label>
        )}
        <label>Hizmet
          <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
            {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="">Diğer</option>
          </select>
        </label>
        {!svc && <label>Başlık<input name="title" placeholder="Uygulama" /></label>}
        <label>Oda / cihaz
          <select name="room_id" key={"r" + svc} defaultValue={room}>
            {props.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} step={300} required /></label>
        <label>Süre (dk)<input type="number" name="minutes" min={10} max={240} key={"m" + svc} defaultValue={s?.minutes ?? 45} /></label>
        {!pkg && <label>Ücret (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={s?.price ?? 0} /></label>}
      </div>
      {pkg && <p className="muted" style={{ margin: "8px 0 0" }}>Paket seansı: ücret paketten karşılanır, müşteri geldi olarak işaretlenince 1 seans düşer.</p>}
      {!customer && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="consent" required />
          <span>Müşteriyi aydınlattım; cilt ve uygulama bilgilerinin işlenmesi için açık rızasını aldım (KVKK m.6).</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Randevuyu kaydet</button>
    </form>
  );
}
