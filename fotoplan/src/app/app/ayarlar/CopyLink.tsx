"use client";
import { useState } from "react";

export default function CopyLink({ url }: { url: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="btns" style={{ alignItems: "center" }}>
      <input readOnly value={url} onFocus={(e) => e.target.select()} style={{ flex: "1 1 260px" }} />
      <button type="button" className="ghost" onClick={() => navigator.clipboard.writeText(url).then(() => setOk(true))}>{ok ? "Kopyalandı" : "Kopyala"}</button>
      <a className="btn ghost" href={url} target="_blank" rel="noopener noreferrer">Aç</a>
    </div>
  );
}
