"use client";
import { useState } from "react";

type Svc = { id: string; name: string; minutes: number; price: number; lane: string };
type PetOpt = { id: string; label: string };

const SPECIES: [string, string][] = [["kedi", "Kedi"], ["kopek", "Köpek"], ["kus", "Kuş"], ["tavsan", "Tavşan"], ["kemirgen", "Kemirgen"], ["surungen", "Sürüngen"], ["diger", "Diğer"]];

export default function NewAppointment(props: {
  action: (f: FormData) => void; back: string; pets: PetOpt[]; services: Svc[];
  date: string; time: string; petId: string;
}) {
  const [pet, setPet] = useState(props.petId);
  const [svc, setSvc] = useState(props.services[0]?.id ?? "");
  const s = props.services.find((x) => x.id === svc);
  return (
    <form action={props.action}>
      <input type="hidden" name="back" value={props.back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 10 }}>
        <label>Hayvan (sahibi)
          <select name="pet_id" value={pet} onChange={(e) => setPet(e.target.value)}>
            <option value="">+ Yeni sahip ve hayvan</option>
            {props.pets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        {!pet && <label>Sahibin adı soyadı<input name="new_owner" required placeholder="Ad Soyad" /></label>}
        {!pet && <label>Telefon<input name="new_phone" type="tel" placeholder="05xx xxx xx xx" /></label>}
        {!pet && <label>Hayvanın adı<input name="new_pet" required placeholder="Pamuk" /></label>}
        {!pet && (
          <label>Tür
            <select name="new_species" defaultValue="kedi">{SPECIES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        )}
        <label>Hizmet
          <select name="service_id" value={svc} onChange={(e) => setSvc(e.target.value)}>
            {props.services.map((x) => <option key={x.id} value={x.id}>{x.name}{x.lane === "kuafor" ? " (kuaför)" : ""}</option>)}
            <option value="">Diğer</option>
          </select>
        </label>
        {!svc && <label>Başlık<input name="title" placeholder="Muayene" /></label>}
        {!svc && (
          <label>Takvim
            <select name="lane" defaultValue="hekim"><option value="hekim">Hekim</option><option value="kuafor">Kuaför</option></select>
          </label>
        )}
        <label>Tarih<input type="date" name="date" defaultValue={props.date} required /></label>
        <label>Saat<input type="time" name="time" defaultValue={props.time} step={300} required /></label>
        <label>Süre (dk)<input type="number" name="minutes" min={5} max={480} key={"m" + svc} defaultValue={s?.minutes ?? 30} /></label>
        <label>Ücret (₺)<input type="number" name="price" min={0} key={"p" + svc} defaultValue={s?.price ?? 0} /></label>
      </div>
      {!pet && (
        <label className="check" style={{ marginTop: 10 }}>
          <input type="checkbox" name="consent" required />
          <span>Hayvan sahibini aydınlattım; hatırlatmalar için iletişim iznini aldım (KVKK).</span>
        </label>
      )}
      <button style={{ marginTop: 10 }}>Randevuyu kaydet</button>
    </form>
  );
}
