"use client";
import { useState } from "react";
import type { Service } from "@/lib/firm";
import { UNIT } from "@/lib/util";

/** Fiyat birimi değişince yalnızca ilgili alanlar görünür */
export default function UnitFields({ x }: { x?: Service }) {
  const [unit, setUnit] = useState(x?.unit ?? "is"), per = unit !== "is";
  return (
    <>
      <label>Fiyat neye göre<select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="is">İş başı sabit</option><option value="m2">Metrekare</option><option value="adet">Adet</option></select></label>
      <label>{per ? `1 ${UNIT[unit]} fiyatı (₺)` : "Fiyat (₺)"}<input type="number" name="price" min={0} step="0.01" required defaultValue={x ? Number(x.price) : undefined} /></label>
      {per && <label>En az tutar (₺)<input type="number" name="min_price" min={0} step="0.01" defaultValue={Number(x?.min_price ?? 0)} /></label>}
      <label>{per ? "Sabit süre (saat)" : "Süre (saat)"}<input type="number" name="minutes" min={0.25} max={12} step="any" required defaultValue={(x?.minutes ?? 240) / 60} /></label>
      {per && <label>Her {UNIT[unit]} için ek süre (dk)<input type="number" name="unit_minutes" min={0} max={240} step="0.1" required defaultValue={Number(x?.unit_minutes ?? 1)} /></label>}
    </>
  );
}
