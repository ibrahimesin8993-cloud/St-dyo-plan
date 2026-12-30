import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { UUID, fullDate, hour, localDate } from "@/lib/util";

export const metadata: Metadata = { title: "Görüşmeniz", robots: { index: false }, referrer: "no-referrer" };
type Pub = { office: string; phone: string | null; address: string | null; slug: string | null; topic: string | null; starts_at: string; minutes: number; status: string; past: boolean };
const TITLE: Record<string, string> = { talep: "Talebiniz ulaştı", onayli: "Görüşmeniz onaylandı", geldi: "Görüşme tamamlandı", gelmedi: "Görüşme yapılamadı", iptal: "Görüşme iptal edildi" };
async function cancel(f: FormData) {
  "use server";
  const t = String(f.get("token") ?? "");
  if (!UUID.test(t)) notFound();
  const supabase = await createClient(), { data } = await supabase.rpc("cancel_meeting", { p_token: t });
  redirect(`/g/${t}?${data === "ok" ? "tamam=" + encodeURIComponent("Görüşme iptal edildi.") : "hata=" + encodeURIComponent("Bu görüşme artık buradan iptal edilemiyor, büroyu arayın.")}`);
}
export default async function Gorusme({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { token } = await params, sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient(), { data } = await supabase.rpc("public_meeting", { p_token: token });
  if (!data) notFound();
  const x = data as Pub, live = ["talep", "onayli"].includes(x.status);
  return (
    <div className="auth client">
      <p className="muted" style={{ margin: 0 }}>{x.office}</p><h1>{TITLE[x.status]}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}{sp.tamam && <p className="note" role="status">{sp.tamam}</p>}
      <p style={{ fontSize: 19, textDecoration: x.status === "iptal" ? "line-through" : undefined }}><b>{fullDate(localDate(x.starts_at))}, {hour(x.starts_at)}</b></p>
      <p className="muted">{[x.topic, `${x.minutes} dakika`].filter(Boolean).join(" · ")}</p>
      {x.status === "talep" && <p className="note">Büro onaylayınca kesinleşir. {sp.yeni && "Bu sayfayı kaydedin, durumu buradan görebilirsiniz."}</p>}
      {live && x.address && <p>Adres: <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(x.address)}`} target="_blank" rel="noopener noreferrer">{x.address}</a></p>}
      <p className="btns" style={{ alignItems: "center" }}>{x.phone && <a className="btn ghost" href={`tel:${x.phone.replace(/[^\d+]/g, "")}`}>Büroyu ara: {x.phone}</a>}{!live && x.slug && <Link href={`/r/${x.slug}`}>Yeni görüşme iste</Link>}</p>
      {live && !x.past && <details><summary className="more">Gelemeyeceğim, iptal et</summary><form action={cancel}><input type="hidden" name="token" value={token} /><button className="danger">Evet, iptal et</button></form></details>}
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>BüroPlan ile hazırlandı · <Link href="/yasal/muvekkil">Aydınlatma metni</Link></p>
    </div>
  );
}
