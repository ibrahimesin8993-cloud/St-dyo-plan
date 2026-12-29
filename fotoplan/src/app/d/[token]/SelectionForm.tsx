"use client";
import { useState } from "react";
import { parseList, tl } from "@/lib/util";

/** Fotoğraf seçimi: yazdıkça sayar, sınırı aşınca ek ücreti göndermeden önce gösterir */
export default function SelectionForm({ token, limit, extra, first, note, action }: { token: string; limit: number; extra: number; first: string[]; note: string | null; action: (f: FormData) => Promise<void> }) {
  const [text, setText] = useState(first.join(", ")), n = parseList(text).length, over = Math.max(0, n - limit), blocked = over > 0 && extra === 0;
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} /><input type="hidden" name="extra" value={over * extra} />
      <label>Beğendiğiniz fotoğrafların numaraları<textarea name="list" required rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ör. 0012, 0045, 0107" style={{ fontVariantNumeric: "tabular-nums" }} /></label>
      <p className={`count ${over ? "over" : ""}`} role="status"><b>{n}</b> / {limit} fotoğraf{over > 0 && (extra > 0 ? `. ${over} tanesi ek: ${tl(over * extra)}` : `. ${over} tane çıkarın`)}</p>
      <label>Notunuz (isteğe bağlı)<input name="note" maxLength={500} defaultValue={note ?? ""} placeholder="Ör. 0045 albüm kapağı olsun" /></label>
      <button disabled={n === 0 || blocked} style={{ width: "100%" }}>{over > 0 && !blocked ? `Seçimi gönder, ${tl(over * extra)} eklensin` : "Seçimi gönder"}</button>
      <p className="muted">Gönderince düzenlemeye başlanır. Sonradan değiştirmek için stüdyoyu arayın.</p>
    </form>
  );
}
