"use client";
import { useMemo, useState } from "react";
import { OCCASION, clock, fdate, minutes } from "@/lib/util";

export type TB = { id: string; name: string; area: string; seats: number };
/** Dolu aralıklar servis günü dakikasıyla (1500 = ertesi gün 01:00) */
export type Busy = { t: string; a: number; b: number };
export type Guest = { id: string; label: string; noshows: number; visits: number };

/** Yeni rezervasyon ve düzenleme formu: saate göre dolu masaları kapatır, kişi sayısına uyan masayı önerir */
export default function ReservationForm(props: {
  action: (f: FormData) => void; back?: string; tables: TB[]; busy: Busy[]; day: string; lateUntil: number; stay: number; walkin?: { minute: number; tableId: string };
  guests?: Guest[]; noshowLimit?: number;
  initial?: { id?: string; time?: string; party?: number; minutes?: number; tables?: string[]; customerId?: string; occasion?: string; note?: string; deposit?: number };
}) {
  const i = props.initial ?? {}, editing = !!i.id;
  const [day, setDay] = useState(props.day);
  const [time, setTime] = useState(i.time ?? "20:00");
  const [party, setParty] = useState(i.party ?? 2);
  const [mins, setMins] = useState(i.minutes ?? props.stay);
  const [picked, setPicked] = useState<string[] | null>(props.walkin ? [props.walkin.tableId] : i.tables ?? null);
  const first = props.guests?.find((g) => g.id === i.customerId);
  const [name, setName] = useState(first?.label ?? "");
  const [deposit, setDeposit] = useState(i.deposit ?? 0);
  const guest = props.guests?.find((g) => g.label === name);
  const sameDay = day === props.day;

  const m0 = minutes(time || "0:0"), start = props.walkin?.minute ?? (m0 < props.lateUntil ? m0 + 1440 : m0), end = start + mins;
  const taken = useMemo(() => new Map(props.tables.map((t) => [t.id, sameDay ? props.busy.filter((b) => b.t === t.id && b.a < end && b.b > start) : []])), [props.tables, props.busy, start, end, sameDay]);
  const free = (id: string) => !taken.get(id)?.length;
  // Elle seçilmediyse: gruba yeten en küçük boş masa
  const suggestion = props.tables.filter((t) => t.seats >= party && free(t.id)).sort((a, b) => a.seats - b.seats)[0];
  const sel = (picked ?? (suggestion ? [suggestion.id] : [])).filter((id) => editing || props.walkin || free(id));
  const seats = props.tables.filter((t) => sel.includes(t.id)).reduce((a, t) => a + t.seats, 0);
  const toggle = (id: string) => setPicked(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const areas = [...new Set(props.tables.map((t) => t.area))];

  return (
    <form action={props.action}>
      {props.back && <input type="hidden" name="back" value={props.back} />}
      {editing && <input type="hidden" name="id" value={i.id} />}
      {props.walkin && <input type="hidden" name="source" value="kapida" />}
      <div className="fields">
        {!props.walkin && !editing && <><input type="hidden" name="day" value={day} /><label>Gün<input value={fdate(day, true)} readOnly disabled /></label></>}
        {editing && <label>Gün<input type="date" name="day" value={day} onChange={(e) => setDay(e.target.value)} required /></label>}
        {!props.walkin && <label>Saat<input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} step={900} required /></label>}
        <label>Kişi sayısı<input type="number" name="party" min={1} max={500} value={party || ""} onChange={(e) => setParty(Number(e.target.value))} required /></label>
        <label>Oturma süresi (dk)<input type="number" name="minutes" min={15} max={720} step={15} value={mins || ""} onChange={(e) => setMins(Number(e.target.value))} required /></label>
        {!editing && (
          <>
            <label>Misafir{props.walkin && " (isteğe bağlı)"}
              <input name={guest ? undefined : "name"} list="misafirler" value={name} onChange={(e) => setName(e.target.value)} required={!props.walkin} minLength={2} maxLength={guest ? undefined : 100} autoComplete="off" placeholder="Ad yaz ya da listeden seç" />
              <datalist id="misafirler">{props.guests?.map((g) => <option key={g.id} value={g.label} />)}</datalist>
            </label>
            {guest ? <input type="hidden" name="customer_id" value={guest.id} /> : <label>Telefon<input name="phone" type="tel" placeholder="05xx xxx xx xx" autoComplete="off" /></label>}
          </>
        )}
        {!props.walkin && (
          <>
            <label>Özel gün<select name="occasion" defaultValue={i.occasion ?? ""}><option value="">Yok</option>{Object.entries(OCCASION).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Kapora (₺)<input type="number" name="deposit" min={0} value={deposit} onChange={(e) => setDeposit(Number(e.target.value))} /></label>
            <label>Not<input name="note" maxLength={300} defaultValue={i.note} placeholder="Ör. pencere kenarı, mama sandalyesi" /></label>
          </>
        )}
      </div>
      {guest && (
        <p className={guest.noshows >= (props.noshowLimit ?? 2) ? "note warn" : "note"} style={{ marginBottom: 10 }}>
          Kayıtlı misafir: {guest.visits} kez geldi{guest.noshows ? `, son bir yılda ${guest.noshows} kez gelmedi. Telefonla teyit etmeni öneririz.` : "."}
        </p>
      )}
      <p className="muted" style={{ margin: "6px 0 2px" }}>
        {sel.length ? <>Seçilen: <b>{seats} kişilik</b>{seats < party && <span className="err"> · {party} kişi için {party - seats} sandalye eksik, bir masa daha seç</span>}</> : "Masa seçilmedi; sonra da atayabilirsin."}
        {!sameDay && " Gün değişti: masanın doluluğu kaydederken kontrol edilir."}
      </p>
      {areas.map((a) => (
        <div key={a}>
          <span className="muted" style={{ fontSize: 13 }}>{a}</span>
          <div className="pick">
            {props.tables.filter((t) => t.area === a).map((t) => {
              const on = sel.includes(t.id), off = !free(t.id);
              const next = sameDay && !off ? props.busy.filter((b) => b.t === t.id && b.a >= end && b.a < end + 60).sort((x, y) => x.a - y.a)[0] : undefined;
              return (
                <label key={t.id} className={`${on ? "sel" : ""} ${off ? "off" : ""}`} title={off ? "Bu saatte dolu" : undefined}>
                  <input type="checkbox" name="table" value={t.id} checked={on} disabled={off && !on} onChange={() => toggle(t.id)} />
                  <span><b>{t.name}</b> <span className="muted">{t.seats} kişilik{off ? " · dolu" : next ? ` · ${clock(next.a)}'de dolu` : ""}</span></span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      {!editing && !props.walkin && deposit > 0 && (
        <div className="btns" style={{ alignItems: "center", marginBottom: 8 }}>
          <label className="check" style={{ margin: 0 }}><input type="checkbox" name="deposit_paid" /><span>Kapora şimdi alındı</span></label>
          <label style={{ margin: 0 }}><select name="method" aria-label="Kapora yöntemi" defaultValue="Havale"><option>Havale</option><option>Nakit</option><option>Kart</option></select></label>
        </div>
      )}
      {!editing && !guest && !!name && (
        <label className="check"><input type="checkbox" name="consent" /><span>Misafiri aydınlattım; WhatsApp ile teyit mesajı almayı kabul etti.</span></label>
      )}
      <p className="muted" style={{ fontSize: 13 }}>Not alanına alerji gibi sağlık bilgisi yazma; mutfağa sözlü ilet.</p>
      <button className={editing ? "ghost" : ""}>{editing ? "Değişikliği kaydet" : props.walkin ? "Oturt" : "Rezervasyonu kaydet"}</button>
    </form>
  );
}
