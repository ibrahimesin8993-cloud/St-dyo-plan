"use client";
import { useState } from "react";

type Svc = { id: string; name: string; minutes: number; price: number };

export default function NewAppointment(props: {
  action: (f: FormData) => void; back: string; customers: { id: string; name: string }[]; services: Svc[];
  staff: { id: string; name: string }[]; date: string; time: string; customerId: string; staffId: string; loyalty: boolean;
}) {
  const [customer, setCustomer] = useState(props.customerId);
  const [svc, setSvc] = useState(props.services[0]?.id ?? "");
  const [reward, setReward] = useState(false);
  const s = props.services.find((x) => x.id === svc);
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Müşteri
          <select name="customer_id" value={customer} onChange={(e) => setCustomer(e.target.value)}>
            <option value="">+ Yeni müşteri</option>
            {props.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!customer && <label>Yeni müşteri adı<input name="new_name" required placeholder="Ad Soyad" /></label>}
        {!customer && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        <label>Personel
          <select name="staff_id" defaultValue={props.staffId || props.staff[0]?.id} required>
            {props.staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label>Hizmet
          <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
            {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            <option value="">Diğer</option>
          </select>
        </label>
        {!svc && <label>Hizmet adı<input name="title" placeholder="Gelin başı" /></label>}
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} step={300} required /></label>
        <label>Süre (dk)<input type="number" name="minutes" min={10} max={480} key={"m" + svc} defaultValue={s?.minutes ?? 30} /></label>
        {!reward && <label>Ücret (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={s?.price ?? 0} /></label>}
      </div>
      {props.loyalty && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="reward" checked={reward} onChange={(e) => setReward(e.target.checked)} />
          <span>Sadakat hediyesi (ücretsiz)</span>
        </label>
      )}
      {!customer && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="consent" required />
          <span>Müşteriyi KVKK aydınlatma metni hakkında bilgilendirdim; randevu hatırlatması için telefonla iletişime izin verdi.</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Randevuyu kaydet</button>
    </form>
  );
}
