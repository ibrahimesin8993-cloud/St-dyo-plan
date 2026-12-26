"use client";
import { useState } from "react";
import { DOC } from "@/lib/util";

/** Konaklayan formunun alanları (panelde ve misafirin kendi sayfasında aynı). Belge görüntüsü alınmaz, yalnızca yazılı bilgi. */
export default function GuestFields({ g, full = false }: { g?: { name: string; nationality: string; doc_kind: string; doc_no: string | null; birth_date: string | null }; full?: boolean }) {
  const [kind, setKind] = useState(g?.doc_kind ?? "tckn");
  return (
    <div className="fields">
      <label>Ad soyad<input name="name" required minLength={2} maxLength={100} defaultValue={g?.name} autoComplete="off" /></label>
      <label>Belge<select name="doc_kind" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(DOC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label>{kind === "tckn" ? "T.C. kimlik no" : "Belge no"}<input name="doc_no" defaultValue={g?.doc_no ?? ""} required={full} autoComplete="off" {...(kind === "tckn" ? { inputMode: "numeric" as const, pattern: "[1-9][0-9]{10}", title: "11 rakam", maxLength: 11 } : { maxLength: 30, minLength: 3 })} /></label>
      {kind !== "tckn" ? <label>Uyruk<input name="nationality" required minLength={2} maxLength={60} defaultValue={g && g.doc_kind !== "tckn" ? g.nationality : ""} placeholder="Ör. Almanya" /></label> : <input type="hidden" name="nationality" value="Türkiye" />}
      <label>Doğum tarihi<input type="date" name="birth_date" min="1900-01-02" required={full} defaultValue={g?.birth_date ?? ""} /></label>
    </div>
  );
}
