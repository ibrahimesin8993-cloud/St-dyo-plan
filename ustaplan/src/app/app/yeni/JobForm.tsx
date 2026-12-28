"use client";
import { useState } from "react";
import type { Address, Service, Team } from "@/lib/firm";
import { priceText } from "@/lib/util";
import { addJob } from "../actions";
import CustomerFields, { type Pick } from "../CustomerFields";

export type Initial = { customer?: string; address?: string; day: string; time: string; team?: string; title?: string; note?: string; device?: string; warranty?: string };
/** Yeni iş: müşteri ve adres kartı, hizmet (fiyat ve süre dolar), gün ve ekip */
export default function JobForm({ customers, addresses, services, teams, districts, initial }: { customers: Pick[]; addresses: Address[]; services: Service[]; teams: Team[]; districts: string[]; initial: Initial }) {
  const match = initial.device ? services.find((s) => /bakım/i.test(s.name)) : undefined;
  const [sid, setSid] = useState(initial.warranty ? "" : initial.device ? match?.id ?? "" : services[0]?.id ?? "");
  const service = services.find((x) => x.id === sid);
  const [price, setPrice] = useState<string | null>(initial.warranty ? "0" : null), [hours, setHours] = useState<string | null>(null);
  return (
    <form action={addJob}>
      {initial.device && <input type="hidden" name="device_id" value={initial.device} />}
      {initial.warranty && <input type="hidden" name="warranty_of" value={initial.warranty} />}
      <CustomerFields customers={customers} addresses={addresses} districts={districts} initial={initial.customer} address={initial.address} />
      <div className="box">
        <h2>İş</h2>
        <div className="fields">
          <label>Hizmet
            <select name="service_id" value={sid} onChange={(e) => { setSid(e.target.value); setPrice(initial.warranty ? "0" : null); setHours(null); }}>
              {services.map((x) => <option key={x.id} value={x.id}>{x.name} ({priceText(x)})</option>)}
              <option value="">Başka iş</option>
            </select>
          </label>
          {(!service || initial.title) && <label>İşin adı<input name="title" required maxLength={100} defaultValue={initial.title} placeholder="Ör. balkon gideri onarımı" /></label>}
          <label>Tutar (₺)<input type="number" name="price" min={0} step="0.01" required value={price ?? (service ? Number(service.price) : "")} onChange={(e) => setPrice(e.target.value)} /></label>
        </div>
        <label>Arıza / iş notu (ekip görür)<input name="note" maxLength={500} defaultValue={initial.note} placeholder="Ör. salon kliması su damlatıyor, hata kodu E6" /></label>
        <p className="muted" style={{ margin: 0 }}>Malzeme ve ek kalemleri iş açıldıktan sonra yazarsın. Önce fiyat vermen gerekiyorsa teklif hazırla.</p>
      </div>
      <div className="box">
        <h2>Zaman ve ekip</h2>
        <div className="fields">
          <label>Gün<input type="date" name="day" required defaultValue={initial.day} /></label>
          <label>Saat<input type="time" name="time" required defaultValue={initial.time} /></label>
          <label>Süre (saat){" "}<input type="number" name="minutes" min={0.25} max={12} step={0.25} required value={hours ?? (service ? service.minutes / 60 : 1)} onChange={(e) => setHours(e.target.value)} /></label>
          <label>Kaç gün sürer<input type="number" name="days" min={1} max={60} required defaultValue={1} /></label>
          <label>Ekip<select name="team_id" defaultValue={initial.team ?? teams[0]?.id ?? ""}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.members && ` (${t.members})`}</option>)}<option value="">Sonra atayacağım</option></select></label>
        </div>
        <button>İşi kaydet</button>
      </div>
    </form>
  );
}
