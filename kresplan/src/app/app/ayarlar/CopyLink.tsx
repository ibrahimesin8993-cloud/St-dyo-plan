"use client";
import { useState } from "react";

/** Kopyalanabilir metin; `open` ise bağlantı olarak da açılır */
export default function CopyLink({ url, open = true }: { url: string; open?: boolean }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="btns" style={{ alignItems: "center" }}>
      {open
        ? <input readOnly value={url} aria-label="Bağlantı" onFocus={(e) => e.target.select()} style={{ flex: "1 1 260px" }} />
        : <textarea readOnly value={url} aria-label="Mesaj metni" onFocus={(e) => e.target.select()} rows={5} />}
      <button type="button" className="ghost" onClick={() => navigator.clipboard.writeText(url).then(() => setOk(true), () => {})}>{ok ? "Kopyalandı" : "Kopyala"}</button>
      {open && <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer">Aç</a>}
    </div>
  );
}
