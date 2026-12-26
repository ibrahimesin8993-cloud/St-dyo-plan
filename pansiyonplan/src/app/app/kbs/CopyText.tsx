"use client";
import { useState } from "react";

/** Numaraya dokununca panoya kopyalar (KBS ekranına yapıştırmak için) */
export default function CopyText({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return <button type="button" className="copy" onClick={() => navigator.clipboard.writeText(text).then(() => setOk(true))} title="Kopyala">{text}{ok && " ✓"}</button>;
}
