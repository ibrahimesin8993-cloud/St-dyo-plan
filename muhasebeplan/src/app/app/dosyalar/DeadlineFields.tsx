"use client";
import { useState } from "react";
import { UNITS } from "@/lib/util";

/** Sık kullanılan süreler: ad, sayı, birim, adli tatilden etkilenir mi. Kullanıcı her alanı değiştirebilir. */
const PRESETS: [string, number, string, boolean][] = [
  ["Cevap dilekçesi", 2, "hafta", true], ["Cevaba cevap", 2, "hafta", true], ["Bilirkişi raporuna itiraz", 2, "hafta", true], ["İstinaf başvurusu", 2, "hafta", true], ["Temyiz başvurusu", 2, "hafta", true],
  ["Ödeme emrine itiraz", 7, "gun", false], ["İptal davası (idari)", 60, "gun", true], ["Vergi davası", 30, "gun", true], ["İşe iade: arabulucuya başvuru", 1, "ay", false],
];
export default function DeadlineFields({ recess, day }: { recess: boolean; day: string }) {
  const [title, setTitle] = useState(""), [count, setCount] = useState("2"), [unit, setUnit] = useState("hafta"), [rec, setRec] = useState(recess);
  return (
    <>
      <label>Hazır süreler<select value={PRESETS.some((p) => p[0] === title) ? title : ""} onChange={(e) => { const p = PRESETS.find((x) => x[0] === e.target.value); if (p) { setTitle(p[0]); setCount(String(p[1])); setUnit(p[2]); setRec(p[3] && recess); } }}><option value="">Seç ya da elle yaz</option>{PRESETS.map((p) => <option key={p[0]}>{p[0]}</option>)}</select></label>
      <div className="fields">
        <label>İşlem<input name="title" required minLength={2} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Tebliğ tarihi<input type="date" name="from" required defaultValue={day} /></label>
        <label>Süre<input type="number" name="count" min={1} max={1000} required value={count} onChange={(e) => setCount(e.target.value)} /></label>
        <label>Birim<select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>{Object.entries(UNITS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="check"><input type="checkbox" name="etebligat" /><span>E-tebligat: yazdığım tarih kutuya ulaştığı gün (5 gün eklenir)</span></label>
      <label className="check"><input type="checkbox" name="recess" checked={rec} onChange={(e) => setRec(e.target.checked)} /><span>Adli tatilde biterse uzar</span></label>
    </>
  );
}
