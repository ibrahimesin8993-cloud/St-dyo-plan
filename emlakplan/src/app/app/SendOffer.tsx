"use client";
import { markOffer } from "./actions";

/** Tek dokunuşla: WhatsApp'ı hazır mesajla açar ve portföyü "gönderildi" olarak işaretler */
export default function SendOffer({ href, customer, listing, back }: { href: string | null; customer: string; listing: string; back: string }) {
  return (
    <form action={markOffer} onSubmit={() => { if (href) window.open(href, "_blank", "noopener"); }} className="inline">
      <input type="hidden" name="customer_id" value={customer} /><input type="hidden" name="listing_id" value={listing} /><input type="hidden" name="back" value={back} />
      <button className={href ? "wa" : "ghost"} data-href={href ?? undefined} style={{ minHeight: 36, padding: "6px 12px", fontSize: 14 }}>{href ? "WhatsApp'tan gönder" : "Gönderildi işaretle"}</button>
    </form>
  );
}
