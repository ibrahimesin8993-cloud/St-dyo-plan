import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KINDS, fdate, localTime, tl, type Kind } from "@/lib/util";

export const metadata: Metadata = { title: "Rezervasyonunuz", robots: { index: false }, referrer: "no-referrer" };

type Res = {
  restaurant: string; kind: Kind; phone: string | null; address: string | null; slug: string | null; day: string; starts_at: string; party: number; area: string | null;
  status: string; confirmed: boolean; grace_minutes: number; cancel_hours: number; can_cancel: boolean; upcoming: boolean; deposit: number; deposit_note: string | null; deposit_paid: number;
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function reply(f: FormData) {
  "use server";
  const token = String(f.get("token") ?? ""), action = String(f.get("action") ?? "");
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reservation_reply", { p_token: token, p_action: action });
  const hata = error ? "Bir sorun oluştu, tekrar deneyin." : data === "gec" ? "İptal süresi geçti, lütfen işletmeyi arayın." : data !== "ok" ? "Bu rezervasyon artık değiştirilemiyor." : "";
  redirect(`/d/${token}${hata ? `?hata=${encodeURIComponent(hata)}` : ""}`);
}

export default async function MisafirSayfasi({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ yeni?: string; hata?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (!UUID.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_reservation", { p_token: token });
  if (!data) notFound();
  const r = data as Res, open = r.upcoming && (r.status === "planli" || r.status === "talep"), left = Number(r.deposit) - Number(r.deposit_paid);
  const title = r.status === "iptal" ? "Rezervasyon iptal edildi" : r.status === "gelmedi" ? "Bu rezervasyona gelinmedi" : r.status === "talep" ? "Talebinizi aldık" : r.status === "planli" ? (r.confirmed ? "Sizi bekliyoruz" : "Masanız ayrıldı") : "Bizi seçtiğiniz için teşekkürler";
  const Btn = ({ action, children, ...p }: { action: string; children: React.ReactNode; className?: string }) => <form action={reply}><input type="hidden" name="token" value={token} /><input type="hidden" name="action" value={action} /><button {...p}>{children}</button></form>;
  return (
    <div className="auth" style={{ maxWidth: 480 }}>
      <p className="muted" style={{ margin: 0 }}>{r.restaurant} · {KINDS[r.kind]}</p>
      <h1 style={{ fontSize: 32 }}>{title}</h1>
      {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
      <p style={{ fontSize: 20, margin: "14px 0 4px", textDecoration: r.status === "iptal" ? "line-through" : undefined }}><b>{fdate(r.day, true)}, {localTime(r.starts_at)}</b></p>
      <p style={{ margin: 0 }}>{r.party} kişi{r.area && ` · ${r.area}`}</p>
      {r.address && <p className="muted"><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.restaurant} ${r.address}`)}`} target="_blank" rel="noopener noreferrer">{r.address}</a></p>}
      {open && r.status === "talep" && (
        <div className="note" style={{ marginTop: 14 }}>
          {left > 0 ? <>Masanın kesinleşmesi için <b>{tl(left)} kapora</b> bekleniyor; tutar hesabınızdan düşülür.{r.deposit_note && <><br /><br />{r.deposit_note}</>}</> : "İşletme onaylayınca masanız kesinleşir. Sizi arayabilir ya da WhatsApp'tan yazabilirler."}
        </div>
      )}
      {open && r.status === "planli" && <p className="note" style={{ marginTop: 14 }}>{r.confirmed ? "Geleceğinizi bildirdiniz, teşekkürler." : sp.yeni ? "Bu sayfayı kaydedin: planınız değişirse buradan iptal edebilirsiniz." : "Geliyor musunuz? Tek dokunuşla bildirin."} Gecikirseniz masanız {r.grace_minutes} dakika bekletilir.</p>}
      {open && (
        <div className="btns" style={{ marginTop: 14 }}>
          {r.status === "planli" && !r.confirmed && <Btn action="geliyorum">Geliyorum</Btn>}
          {r.can_cancel ? <Btn action="iptal" className="danger">Rezervasyonu iptal et</Btn> : <span className="muted">Rezervasyona {r.cancel_hours} saatten az kaldığı için iptali telefonla yapın.</span>}
        </div>
      )}
      <p style={{ marginTop: 18 }}>{r.phone && <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`}>Ara: {r.phone}</a>}{r.phone && r.slug && !open && " · "}{r.slug && !open && <Link href={`/r/${r.slug}`}>Yeni rezervasyon yap</Link>}</p>
      <p className="muted" style={{ fontSize: 12, marginTop: 24 }}>MasaPlan ile hazırlandı · <Link href="/yasal/misafir">Aydınlatma metni</Link></p>
    </div>
  );
}
