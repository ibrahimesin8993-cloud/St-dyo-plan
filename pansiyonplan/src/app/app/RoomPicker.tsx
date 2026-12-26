"use client";
import { useState } from "react";
import { tl } from "@/lib/util";

export type RoomOption = { id: string; name: string; kind: string; capacity: number; price: number; free: boolean; clean: boolean };

/** Oda seçimi: dolu odaları kapatır, kişi sayısına uyan en küçük boş odayı önerir; toplam ve kapora seçime göre dolar, elle değiştirilebilir */
export default function RoomPicker({ rooms, people, picked, price, deposit, depositPct = 0, nights, soon = false }: {
  rooms: RoomOption[]; people: number; picked?: string[]; price?: number; deposit?: number; depositPct?: number; nights: number; soon?: boolean;
}) {
  const best = rooms.filter((r) => r.free && r.capacity >= people).sort((a, b) => a.capacity - b.capacity || a.price - b.price)[0];
  const [sel, setSel] = useState<string[]>(() => picked?.filter((id) => rooms.some((r) => r.id === id && r.free)) ?? (best ? [best.id] : []));
  const [manualPrice, setManualPrice] = useState<string | null>(price === undefined ? null : String(price));
  const [manualDeposit, setManualDeposit] = useState<string | null>(deposit === undefined ? null : String(deposit));
  const chosen = rooms.filter((r) => sel.includes(r.id)), beds = chosen.reduce((a, r) => a + r.capacity, 0), list = chosen.reduce((a, r) => a + r.price, 0);
  const total = manualPrice ?? String(list), dep = manualDeposit ?? String(Math.round((Number(total) || 0) * depositPct / 100));
  const kinds = [...new Set(rooms.map((r) => r.kind))];
  return (
    <>
      {kinds.map((k) => (
        <div key={k}>
          <span className="muted">{k}</span>
          <div className="pick">
            {rooms.filter((r) => r.kind === k).map((r) => {
              const on = sel.includes(r.id);
              return (
                <label key={r.id} className={`${on ? "sel" : ""} ${r.free ? "" : "off"}`} title={r.free ? undefined : "Bu tarihlerde dolu"}>
                  <input type="checkbox" name="room" value={r.id} checked={on} disabled={!r.free} onChange={() => setSel(on ? sel.filter((x) => x !== r.id) : [...sel, r.id])} />
                  <span><b>{r.name}</b> <span className="muted">{r.capacity} kişilik · {r.free ? tl(r.price) : "dolu"}{r.free && soon && !r.clean && " · temizlenecek"}</span></span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
      <p className="muted" style={{ margin: "4px 0 12px" }}>
        {sel.length ? <>Seçilen: <b>{beds} kişilik</b>, liste fiyatı {nights} gece için <b>{tl(list)}</b>{beds < people && <span className="err"> · {people} kişi için {people - beds} yatak eksik, bir oda daha seç ya da ek yatak koy</span>}</> : <span className="err">{best ? "En az bir oda seç." : `${people} kişinin sığacağı tek boş oda yok; birden çok oda seçebilirsin.`}</span>}
      </p>
      <div className="fields">
        <label>Toplam tutar (₺)<input type="number" name="price" min={0} step="0.01" required value={total} onChange={(e) => setManualPrice(e.target.value)} /></label>
        <label>İstenen kapora (₺)<input type="number" name="deposit" min={0} step="0.01" value={dep} onChange={(e) => setManualDeposit(e.target.value)} /></label>
      </div>
      {manualPrice !== null && Number(manualPrice) !== list && sel.length > 0 && <p className="muted" style={{ marginTop: 0 }}>Tutar liste fiyatından farklı. <button type="button" className="link" onClick={() => setManualPrice(null)}>Liste fiyatını kullan ({tl(list)})</button></p>}
    </>
  );
}
