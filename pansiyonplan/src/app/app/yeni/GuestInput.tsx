"use client";
import { useState } from "react";

/** Kayıtlı misafiri listeden seçer ya da ad + telefonla yeni misafir açar */
export default function GuestInput({ guests, initial, children }: { guests: { id: string; label: string }[]; initial?: string; children: React.ReactNode }) {
  const [name, setName] = useState(guests.find((g) => g.id === initial)?.label ?? "");
  const guest = guests.find((g) => g.label === name);
  return (
    <>
      <div className="fields">
        <label>Misafir
          <input name={guest ? undefined : "name"} list="misafirler" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={guest ? undefined : 100} autoComplete="off" placeholder="Ad yaz ya da listeden seç" />
          <datalist id="misafirler">{guests.map((g) => <option key={g.id} value={g.label} />)}</datalist>
        </label>
        {guest ? <input type="hidden" name="customer_id" value={guest.id} /> : <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" autoComplete="off" /></label>}
        {children}
      </div>
      {!guest && <label className="check"><input type="checkbox" name="consent" /><span>Misafiri aydınlattım; WhatsApp ile yazılmasını kabul etti.</span></label>}
    </>
  );
}
