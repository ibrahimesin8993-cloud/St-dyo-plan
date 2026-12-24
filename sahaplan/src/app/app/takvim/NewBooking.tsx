"use client";
import { useState } from "react";

type F = { id: string; name: string; slot_minutes: number; price: number; peak_price: number | null; peak_from: number };

export default function NewBooking(props: {
  action: (f: FormData) => void; back: string; customers: { id: string; label: string }[]; fields: F[];
  date: string; time: string; fieldId: string; customerId: string; deposit: number;
}) {
  const [customer, setCustomer] = useState(props.customerId);
  const [field, setField] = useState(props.fieldId || props.fields[0]?.id || "");
  const [time, setTime] = useState(props.time);
  const [paid, setPaid] = useState(false);
  const f = props.fields.find((x) => x.id === field);
  const hour = Number(time.slice(0, 2)) || 0;
  const price = f ? (f.peak_price != null && hour >= f.peak_from ? f.peak_price : f.price) : 0;
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Saha
          <select name="field_id" value={field} onChange={(e) => setField(e.target.value)} required>
            {props.fields.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </label>
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} step={1800} required /></label>
        <label>Süre (dk)<input type="number" name="minutes" min={30} max={240} step={30} key={"m" + field} defaultValue={f?.slot_minutes ?? 60} /></label>
        <label>Müşteri / takım
          <select name="customer_id" value={customer} onChange={(e) => setCustomer(e.target.value)}>
            <option value="">+ Yeni müşteri</option>
            {props.customers.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        {!customer && <label>Ad soyad<input name="new_name" required placeholder="Takım kaptanı" /></label>}
        {!customer && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        {!customer && <label>Takım adı<input name="new_team" placeholder="İsteğe bağlı" /></label>}
        <label>Ücret (₺)<input type="number" name="price" min={0} key={"p" + field + hour} defaultValue={price} /></label>
        <label>Kapora (₺)<input type="number" name="deposit" min={0} defaultValue={props.deposit} /></label>
        <label>Not<input name="note" placeholder="Ör. forma rengi, top" /></label>
      </div>
      <label className="check" style={{ marginTop: 10 }}>
        <input type="checkbox" name="deposit_paid" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
        <span>Kapora şimdi alındı</span>
      </label>
      {paid && (
        <label style={{ maxWidth: 220 }}>Kapora yöntemi<select name="method" defaultValue="Havale"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
      )}
      {!customer && (
        <label className="check">
          <input type="checkbox" name="consent" />
          <span>Müşteriyi aydınlattım; WhatsApp ile hatırlatma mesajı almayı kabul etti.</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Rezervasyonu kaydet</button>
    </form>
  );
}
