"use client";
import { useState } from "react";
import type { Address, Service, Team } from "@/lib/firm";
import { EVERY, SHORT_DAYS, UNIT, quote, tl, weekday } from "@/lib/util";
import { addJob } from "../actions";

type C = { id: string; label: string };
/** Yeni iş: müşteri ve adres kartı, hizmet (fiyat ve süre dolar), ekip, tekrar */
export default function JobForm({ customers, addresses, services, teams, districts, initial }: {
  customers: C[]; addresses: Address[]; services: Service[]; teams: Team[]; districts: string[]; initial: { customer?: string; day: string; time: string; team?: string; repeat: boolean };
}) {
  const [name, setName] = useState(customers.find((c) => c.id === initial.customer)?.label ?? "");
  const customer = customers.find((c) => c.label === name), mine = addresses.filter((a) => a.customer_id === customer?.id);
  const [address, setAddress] = useState("");
  const chosen = mine.find((a) => a.id === address) ?? (address === "yeni" ? undefined : mine[0]);
  const [sid, setSid] = useState(services[0]?.id ?? ""), [qty, setQty] = useState("100"), [day, setDay] = useState(initial.day);
  const service = services.find((x) => x.id === sid), q = service && quote(service, Math.max(1, Number(qty) || 1));
  const [price, setPrice] = useState<string | null>(null), [hours, setHours] = useState<string | null>(null), [every, setEvery] = useState(initial.repeat ? "1" : "0");
  return (
    <form action={addJob}>
      <div className="box">
        <h2>Müşteri ve adres</h2>
        <div className="fields">
          <label>Müşteri
            <input name={customer ? undefined : "name"} list="musteriler" value={name} onChange={(e) => { setName(e.target.value); setAddress(""); }} required minLength={2} maxLength={customer ? undefined : 100} autoComplete="off" placeholder="Ad yaz ya da listeden seç" />
            <datalist id="musteriler">{customers.map((c) => <option key={c.id} value={c.label} />)}</datalist>
          </label>
          {customer ? <input type="hidden" name="customer_id" value={customer.id} /> : <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" autoComplete="off" /></label>}
          {mine.length > 0 && (
            <label>Adres kartı
              <select value={chosen?.id ?? "yeni"} onChange={(e) => setAddress(e.target.value)}>
                {mine.map((a) => <option key={a.id} value={a.id}>{[a.label, a.district, a.size_note].filter(Boolean).join(" · ")}</option>)}
                <option value="yeni">+ Yeni adres</option>
              </select>
            </label>
          )}
          {chosen && <input type="hidden" name="address_id" value={chosen.id} />}
        </div>
        {chosen ? <p className="muted" style={{ margin: 0 }}>{chosen.address}</p> : <AddressFields districts={districts} />}
        {!customer && <label className="check"><input type="checkbox" name="consent" /><span>Müşteriyi aydınlattım; WhatsApp ile yazılmasını kabul etti.</span></label>}
      </div>
      <div className="box">
        <h2>İş</h2>
        <div className="fields">
          <label>Hizmet
            <select name="service_id" value={sid} onChange={(e) => { setSid(e.target.value); setPrice(null); setHours(null); }}>
              {services.map((x) => <option key={x.id} value={x.id}>{x.name} ({tl(x.price)}{x.unit !== "is" && ` / ${UNIT[x.unit]}`})</option>)}
              <option value="">Başka iş</option>
            </select>
          </label>
          {!service && <label>İşin adı<input name="title" required maxLength={100} placeholder="Ör. düğün sonrası bahçe temizliği" /></label>}
          {service && service.unit !== "is" && <label>Kaç {UNIT[service.unit]}<input type="number" name="qty" min={1} max={5000} required value={qty} onChange={(e) => { setQty(e.target.value); setPrice(null); setHours(null); }} /></label>}
          <label>Tutar (₺){every !== "0" && ", her gidiş"}<input type="number" name="price" min={0} step="0.01" required value={price ?? q?.price ?? ""} onChange={(e) => setPrice(e.target.value)} /></label>
          <label>Süre (saat)<input type="number" name="minutes" min={0.25} max={12} step={0.25} required value={hours ?? (q ? q.minutes / 60 : 4)} onChange={(e) => setHours(e.target.value)} /></label>
        </div>
      </div>
      <div className="box">
        <h2>Zaman ve ekip</h2>
        <div className="fields">
          <label>{every === "0" ? "Gün" : "İlk gün"}<input type="date" name="day" required value={day} onChange={(e) => setDay(e.target.value)} /></label>
          <label>Saat<input type="time" name="time" required defaultValue={initial.time} /></label>
          <label>Ekip<select name="team_id" defaultValue={initial.team ?? teams[0]?.id ?? ""}>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.members && ` (${t.members})`}</option>)}<option value="">Sonra atayacağım</option></select></label>
          <label>Tekrar<select name="every" value={every} onChange={(e) => setEvery(e.target.value)}><option value="0">Tek sefer</option>{Object.entries(EVERY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
        {every !== "0" && (
          <fieldset className="pick" key={day}>
            <legend>Hangi günler</legend>
            {SHORT_DAYS.map((d, i) => <label key={d}><input type="checkbox" name="weekday" value={i + 1} defaultChecked={!!day && weekday(day) === i} />{d}</label>)}
          </fieldset>
        )}
        <label>İş notu (ekip görür)<input name="note" maxLength={300} placeholder="Ör. merdiven getirilsin" /></label>
        <button>{every === "0" ? "İşi kaydet" : "Periyodik işi başlat"}</button>
      </div>
    </form>
  );
}

export function AddressFields({ a, districts }: { a?: Address; districts: string[] }) {
  return (
    <>
      <div className="fields">
        <label>Adres adı<input name="label" required maxLength={40} defaultValue={a?.label ?? "Ev"} placeholder="Ev, ofis, yazlık" /></label>
        <label>İlçe<input name="district" maxLength={60} list="ilceler" defaultValue={a?.district ?? ""} /></label>
        <label>Büyüklük<input name="size_note" maxLength={100} defaultValue={a?.size_note ?? ""} placeholder="3+1, 130 m², 2 banyo" /></label>
      </div>
      <datalist id="ilceler">{districts.map((d) => <option key={d} value={d} />)}</datalist>
      <label>Açık adres<input name="address" required minLength={5} maxLength={300} defaultValue={a?.address} placeholder="Mahalle, sokak, bina no, kat, daire" /></label>
      <div className="fields">
        <label>Kapı kodu / anahtar<input name="entry_note" maxLength={300} defaultValue={a?.entry_note ?? ""} placeholder="Ekip yalnızca iş günü görür" autoComplete="off" /></label>
        <label>Dikkat edilecekler<input name="address_note" maxLength={300} defaultValue={a?.note ?? ""} placeholder="Ör. parkeye az su, kedi var" /></label>
      </div>
    </>
  );
}
