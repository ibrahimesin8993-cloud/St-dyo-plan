"use client";
import { markTold } from "./actions";

/** WhatsApp'ı hazır mesajla açar; told verilirse "haber verildi" diye işaretler */
export default function WaButton({ href, label = "WhatsApp", told }: { href: string | null; label?: string; told?: ["filings" | "hearings", string] }) {
  if (!href) return <span className="muted">Telefon yok</span>;
  return <a className="btn wa small" href={href} target="_blank" rel="noopener noreferrer" onClick={() => { if (told) void markTold(...told); }}>{label}</a>;
}
