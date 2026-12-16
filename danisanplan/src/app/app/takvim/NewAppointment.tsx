"use client";
import { useState } from "react";

type Svc = { id: string; name: string; minutes: number; price: number };

export default function NewAppointment(props: {
  action: (f: FormData) => void; back: string; clients: { id: string; name: string }[]; services: Svc[];
  date: string; time: string; clientId: string;
}) {
  const [client, setClient] = useState(props.clientId);
  const [svc, setSvc] = useState(props.services[0]?.id ?? "");
  const s = props.services.find((x) => x.id === svc);
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Danışan
          <select name="client_id" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">+ Yeni danışan</option>
            {props.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!client && <label>Yeni danışan adı<input name="new_name" required placeholder="Ad Soyad" /></label>}
        {!client && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        <label>Hizmet
          <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
            {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="">Diğer</option>
          </select>
        </label>
        {!svc && <label>Başlık<input name="title" placeholder="Görüşme" /></label>}
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} step={300} required /></label>
        <label>Süre (dk)<input type="number" name="minutes" min={10} max={240} key={"m" + svc} defaultValue={s?.minutes ?? 50} /></label>
        <label>Ücret (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={s?.price ?? 0} /></label>
      </div>
      {!client && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="consent" required />
          <span>Danışandan sağlık verilerinin işlenmesi için açık rıza aldım (KVKK m.6).</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Randevuyu kaydet</button>
    </form>
  );
}
