"use client";
import { useState } from "react";
import type { Address } from "@/lib/firm";

export type Pick = { id: string; label: string };
/** Müşteri ve adres: listeden seç ya da yeni yaz. Yeni iş ve yeni teklif formları kullanır. */
export default function CustomerFields({ customers, addresses, districts, initial, address: first }: { customers: Pick[]; addresses: Address[]; districts: string[]; initial?: string; address?: string }) {
  const [name, setName] = useState(customers.find((c) => c.id === initial)?.label ?? "");
  const customer = customers.find((c) => c.label === name), mine = addresses.filter((a) => a.customer_id === customer?.id);
  const [address, setAddress] = useState(first ?? "");
  const chosen = mine.find((a) => a.id === address) ?? (address === "yeni" ? undefined : mine[0]);
  return (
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
              {mine.map((a) => <option key={a.id} value={a.id}>{[a.label, a.district].filter(Boolean).join(" · ")}</option>)}
              <option value="yeni">+ Yeni adres</option>
            </select>
          </label>
        )}
        {chosen && <input type="hidden" name="address_id" value={chosen.id} />}
      </div>
      {chosen ? <p className="muted" style={{ margin: 0 }}>{chosen.address}</p> : <AddressFields districts={districts} />}
      {!customer && <label className="check"><input type="checkbox" name="consent" /><span>Müşteriyi aydınlattım; WhatsApp ile yazılmasını kabul etti.</span></label>}
    </div>
  );
}

export function AddressFields({ a, districts }: { a?: Address; districts: string[] }) {
  return (
    <>
      <div className="fields">
        <label>Adres adı<input name="label" required maxLength={40} defaultValue={a?.label ?? "Ev"} placeholder="Ev, dükkân, yazlık" /></label>
        <label>İlçe<input name="district" maxLength={60} list="ilceler" defaultValue={a?.district ?? ""} /></label>
      </div>
      <datalist id="ilceler">{districts.map((d) => <option key={d} value={d} />)}</datalist>
      <label>Açık adres<input name="address" required minLength={5} maxLength={300} defaultValue={a?.address} placeholder="Mahalle, sokak, bina no, kat, daire" /></label>
      <div className="fields">
        <label>Kapı kodu / anahtar<input name="entry_note" maxLength={300} defaultValue={a?.entry_note ?? ""} placeholder="Ekip yalnızca iş günü görür" autoComplete="off" /></label>
        <label>Adres notu<input name="address_note" maxLength={300} defaultValue={a?.note ?? ""} placeholder="Ör. ana vana bodrumda" /></label>
      </div>
    </>
  );
}
