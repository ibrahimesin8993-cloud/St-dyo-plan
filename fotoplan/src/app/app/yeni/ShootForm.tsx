"use client";
import { useState } from "react";
import type { Leave, Package, Resource, Shoot } from "@/lib/studio";
import { addDays, at, isDate, isTime, localDate, tl } from "@/lib/util";
import { addShoot } from "../actions";
import { crewBusy } from "../busy";

type Near = Pick<Shoot, "id" | "starts_at" | "minutes" | "busy_until" | "status" | "shoot_crew">;
/** Yeni çekim: paket seçilince fiyat, süre ve ekip dolar; gün değiştikçe kim boş anında görünür */
export default function ShootForm({ customers, packages, all, shoots, leaves, gap, today, initial }: { customers: { id: string; label: string }[]; packages: Package[]; all: Resource[]; shoots: Near[]; leaves: Leave[]; gap: number; today: string; initial: { customer?: string; day: string; crew?: string } }) {
  const [who, setWho] = useState(customers.find((c) => c.id === initial.customer)?.label ?? ""), customer = customers.find((c) => c.label === who);
  const [kid, setKid] = useState(packages[0]?.id ?? ""), k = packages.find((x) => x.id === kid);
  const [day, setDay] = useState(initial.day), [time, setTime] = useState("14:00"), [hours, setHours] = useState(String((k?.minutes ?? 120) / 60)), [room, setRoom] = useState(false), [people, setPeople] = useState(String(k?.people ?? 1));
  const [picked, setPicked] = useState<string[]>(initial.crew ? [initial.crew] : []), [hold, setHold] = useState(false);
  const need = k ? k.needs_room : room, valid = isDate(day) && isTime(time) && Number(hours) > 0;
  const busy = valid ? crewBusy({ starts_at: at(day, time), minutes: Number(hours) * 60 }, all, shoots, leaves, gap) : new Map<string, string>();
  const same = valid ? shoots.filter((x) => localDate(x.starts_at) === day).length : 0;
  const choose = (id: string) => { const x = packages.find((p) => p.id === id); setKid(id); if (x) { setHours(String(x.minutes / 60)); setPeople(String(x.people)); } };
  const ok = picked.filter((id) => !busy.get(id)), nPeople = ok.filter((id) => all.find((r) => r.id === id)?.kind === "kisi").length;
  const boxes = (kind: string, title: string) => all.some((r) => r.kind === kind) && (
    <fieldset className="pick"><legend>{title}</legend>
      {all.filter((r) => r.kind === kind).map((r) => { const b = busy.get(r.id); return <label key={r.id} className={b ? "busy" : ""}><input type="checkbox" name="crew" value={r.id} checked={picked.includes(r.id) && !b} disabled={!!b} onChange={(e) => setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))} /><span>{r.name}{r.job && <small> {r.job}</small>}{b && <small> · {b}</small>}</span></label>; })}
    </fieldset>
  );
  return (
    <form action={addShoot}>
      <div className="grid2">
        <div className="box">
          <h2>Müşteri</h2>
          <label>Ad soyad
            <input name={customer ? undefined : "name"} list="musteriler" value={who} onChange={(e) => setWho(e.target.value)} required minLength={2} maxLength={customer ? undefined : 100} autoComplete="off" placeholder="Ad yaz ya da listeden seç" />
            <datalist id="musteriler">{customers.map((c) => <option key={c.id} value={c.label} />)}</datalist>
          </label>
          {customer ? <input type="hidden" name="customer_id" value={customer.id} /> : (
            <>
              <div className="fields">
                <label>Eşi / nişanlısı<input name="partner" maxLength={100} placeholder="Düğün çekimi için" autoComplete="off" /></label>
                <label>Telefon<input name="phone" type="tel" maxLength={30} placeholder="05xx xxx xx xx" autoComplete="off" /></label>
              </div>
              <label className="check"><input type="checkbox" name="consent" /><span>Müşteriyi aydınlattım; WhatsApp ile yazılmasını kabul etti.</span></label>
            </>
          )}
        </div>
        <div className="box" key={kid}>
          <h2>Paket</h2>
          <label>Paket<select name="package_id" value={kid} onChange={(e) => choose(e.target.value)}>{packages.map((x) => <option key={x.id} value={x.id}>{x.name} ({tl(x.price)})</option>)}<option value="">Paketsiz, özel çekim</option></select></label>
          {!k && <label>Çekimin adı<input name="title" required maxLength={100} placeholder="Ör. konser çekimi" /></label>}
          <div className="fields">
            <label>Fiyat (₺)<input type="number" name="price" min={0} step="0.01" required defaultValue={k ? Number(k.price) : undefined} /></label>
            <label>Kapora (₺)<input type="number" name="deposit" min={0} step="0.01" defaultValue={k ? Number(k.deposit) : 0} /></label>
          </div>
          {k && k.includes.length > 0 && <p className="muted" style={{ margin: 0 }}>{k.includes.join(", ")}</p>}
        </div>
      </div>
      <div className="box">
        <h2>Gün ve ekip</h2>
        <div className="fields">
          <label>Gün<input type="date" name="day" required value={day} onChange={(e) => setDay(e.target.value)} /></label>
          <label>Başlangıç<input type="time" name="time" required value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <label>Süre (saat)<input type="number" name="hours" min={0.25} max={24} step={0.25} required value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <label>Kaç kişi gitmeli<input type="number" name="people" min={1} max={10} required value={people} onChange={(e) => setPeople(e.target.value)} /></label>
          <label>Yer<input name="place" maxLength={300} placeholder={need ? "Boş bırak: stüdyo adresi" : "Mekân adı ve ilçe"} /></label>
        </div>
        {!k && <label className="check"><input type="checkbox" name="needs_room" checked={room} onChange={(e) => setRoom(e.target.checked)} /><span>Stüdyoda, salon gerekiyor</span></label>}
        <p className={`note ${same ? "warn" : ""}`} role="status">{same ? `Bu gün takvimde ${same} çekim daha var.` : "Bu gün takvimde başka çekim yok."}</p>
        {boxes("kisi", `Kim gidiyor (${nPeople} / ${people})`)}
        {(need || !k) && boxes("salon", "Salon")}
        <label>Ekibin göreceği not<input name="note" maxLength={1000} placeholder="Ör. gelin hazırlığı 13.00, drone izni alındı" /></label>
      </div>
      <div className="box">
        <label className="check"><input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} /><span>Kapora henüz gelmedi, günü opsiyonlu tut</span></label>
        {hold && <label style={{ maxWidth: 260 }}>Kapora için son gün<input type="date" name="hold" required min={today} max={day} defaultValue={addDays(today, 2) < day ? addDays(today, 2) : day} /></label>}
        <button>{hold ? "Günü tut" : "Çekimi kaydet"}</button>
      </div>
    </form>
  );
}
