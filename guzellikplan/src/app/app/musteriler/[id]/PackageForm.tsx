"use client";
import { useState } from "react";

type Svc = { id: string; name: string; price: number; package_sessions: number | null; package_price: number | null };

/** Paket satışı: hizmet seçilince önerilen seans sayısı ve paket fiyatı gelir */
export default function PackageForm(props: { action: (f: FormData) => void; customerId: string; back: string; services: Svc[] }) {
  const first = props.services.find((s) => s.package_sessions) ?? props.services[0];
  const [svc, setSvc] = useState(first?.id ?? "");
  const s = props.services.find((x) => x.id === svc);
  const sessions = s?.package_sessions ?? 6;
  const price = s?.package_price ?? (s ? s.price * sessions : 0);
  return (
    <form action={props.action} className="grid" style={{ marginTop: 10 }}>
      <input type="hidden" name="customer_id" value={props.customerId} />
      <input type="hidden" name="back" value={props.back} />
      <label>Hizmet
        <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
          {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          <option value="">Diğer</option>
        </select>
      </label>
      {!svc && <label>Paket adı<input name="name" placeholder="Ör. Karma bakım paketi" /></label>}
      <label>Seans sayısı<input type="number" name="total_sessions" min={1} max={100} key={"s" + svc} defaultValue={sessions} required /></label>
      <label>Paket fiyatı (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={price} required /></label>
      <button>Paketi sat</button>
    </form>
  );
}
