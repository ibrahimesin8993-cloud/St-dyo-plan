"use client";
import { useState } from "react";

type Svc = { id: string; name: string; minutes: number; price: number };

export default function NewAppointment(props: {
  action: (f: FormData) => void; back: string; clients: { id: string; name: string }[]; services: Svc[];
  date: string; time: string; clientId: string; plate: string; bays: number; bayName: string;
}) {
  const [client, setClient] = useState(props.clientId);
  const [svc, setSvc] = useState(props.services[0]?.id ?? "");
  const s = props.services.find((x) => x.id === svc);
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Plaka<input name="plate" defaultValue={props.plate} placeholder="34 ABC 123" autoCapitalize="characters" /></label>
        <label>Müşteri
          <select name="client_id" value={client} onChange={(e) => setClient(e.target.value)}>
            <option value="">+ Yeni müşteri</option>
            {props.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!client && <label>Yeni müşteri adı<input name="new_name" placeholder="Ad Soyad / Firma" /></label>}
        {!client && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        <label>Hizmet
          <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
            {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="">Diğer</option>
          </select>
        </label>
        {!svc && <label>Başlık<input name="title" placeholder="Arıza kontrolü" /></label>}
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} step={300} required /></label>
        <label>{props.bayName}
          <select name="bay" defaultValue="0">
            <option value="0">İlk boş olan</option>
            {Array.from({ length: props.bays }, (_, i) => <option key={i} value={i + 1}>{props.bayName} {i + 1}</option>)}
          </select>
        </label>
        <label>Süre (dk)<input type="number" name="minutes" min={10} max={600} key={"m" + svc} defaultValue={s?.minutes ?? 60} /></label>
        <label>Tahmini ücret (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={s?.price ?? 0} /></label>
      </div>
      <p className="muted" style={{ margin: "6px 0 0" }}>Plaka kayıtlıysa müşteri araç kartından gelir. Kayıtlı değilse seçtiğin müşteriye yeni araç kartı açılır.</p>
      {!client && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="consent" />
          <span>Yeni müşteriyi KVKK kapsamında aydınlattım; randevu ve bakım hatırlatmaları için iletişim iznini aldım.</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Randevuyu kaydet</button>
    </form>
  );
}
