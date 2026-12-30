"use client";
import { useState } from "react";
import { MATTERS } from "@/lib/util";

type M = { kind: string; title: string; court: string | null; file_no: string | null; opponent: string | null; recess: boolean; restricted: boolean };
/** Dosya alanları. İş ve aile davaları ile icra adli tatilden etkilenmediği için işaret türe göre gelir (HMK m.103). */
export default function MatterFields({ x, expert }: { x?: M; expert: boolean }) {
  const [kind, setKind] = useState(x?.kind ?? "dava"), [recess, setRecess] = useState(x?.recess ?? true), [secret, setSecret] = useState(x?.restricted ?? false);
  return (
    <>
      <div className="fields">
        <label>Tür<select name="kind" value={kind} onChange={(e) => { setKind(e.target.value); setRecess(["dava", "idari", "ceza"].includes(e.target.value)); }}>{Object.entries(MATTERS).filter(([k]) => expert || k !== "ceza").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Konu<input name="title" required minLength={2} maxLength={120} defaultValue={x?.title} placeholder="Ör. işe iade" /></label>
        <label>Mahkeme / daire<input name="court" maxLength={120} defaultValue={x?.court ?? ""} placeholder="Ankara 4. İş Mahkemesi" /></label>
        <label>Esas / dosya no<input name="file_no" maxLength={40} defaultValue={x?.file_no ?? ""} placeholder="2027/123" /></label>
        <label>Karşı taraf<input name="opponent" maxLength={160} defaultValue={x?.opponent ?? ""} /></label>
      </div>
      <label className="check"><input type="checkbox" name="recess" checked={recess} onChange={(e) => setRecess(e.target.checked)} /><span>Adli tatile tabi (20 Temmuz – 31 Ağustos)</span></label>
      {expert && <label className="check"><input type="checkbox" name="restricted" checked={secret || kind === "ceza"} disabled={kind === "ceza"} onChange={(e) => setSecret(e.target.checked)} /><span>Gizli: çalışanlar bu dosyayı göremez{kind === "ceza" && " (ceza dosyasında her zaman açık)"}</span></label>}
    </>
  );
}
