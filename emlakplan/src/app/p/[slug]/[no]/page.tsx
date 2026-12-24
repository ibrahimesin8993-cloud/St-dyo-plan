import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { KIND, addDays, isDate, isTime, place, priceOf, specs, tl, today } from "@/lib/util";
import { Contact, MSG, Shell, getOffice, officeOr404 } from "../shared";

type P = { params: Promise<{ slug: string; no: string }>; searchParams: Promise<Record<string, string | undefined>> };

async function request(f: FormData) {
  "use server";
  const g = (k: string) => String(f.get(k) ?? "").trim();
  const base = `/p/${encodeURIComponent(g("slug"))}/${encodeURIComponent(g("no"))}`;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_viewing", {
    p_slug: g("slug"), p_no: Number(g("no")) || 0, p_name: g("name"), p_phone: g("phone"),
    p_date: isDate(g("date")) ? g("date") : null, p_time: isTime(g("time")) ? g("time") : null, p_consent: f.get("consent") === "on",
  });
  if (error) redirect(base + "?hata=" + encodeURIComponent("Bir sorun oluştu, tekrar dene.") + "#istek");
  if (data !== "ok") redirect(base + "?hata=" + encodeURIComponent(MSG[String(data)] ?? "İstek gönderilemedi.") + "#istek");
  redirect(base + "?tamam=1#istek");
}

export async function generateMetadata({ params }: P) {
  const { slug, no } = await params;
  const o = await getOffice(slug), l = o?.listings.find((x) => String(x.no) === no);
  return l && o ? { title: `${l.title} · ${o.name}`, description: `${KIND[l.kind]} · ${specs(l)} · ${place(l)} · ${priceOf(l)}` } : { title: "İlan" };
}

export default async function Ilan({ params, searchParams }: P) {
  const { slug, no } = await params;
  const sp = await searchParams;
  const o = await officeOr404(slug);
  const l = o.listings.find((x) => String(x.no) === no);
  if (!l) return <Shell o={o} slug={slug}><p className="note">Bu ilan artık yayında değil. <Link href={`/p/${slug}`}>Diğer ilanlara bak</Link></p></Shell>;
  const facts: [string, string | null][] = [
    ["Konum", `${place(l)}, ${l.city}`], ["Ada / parsel", l.block_no || l.parcel_no ? `${l.block_no ?? "–"} / ${l.parcel_no ?? "–"}` : null], ["Oda", l.rooms],
    ["Metrekare", l.m2 ? `${new Intl.NumberFormat("tr-TR").format(l.m2)} m²` : null], ["Kat", l.floor], ["Bina yaşı", l.building_age === null ? null : String(l.building_age)],
    ["Aylık aidat", l.dues === null ? null : tl(l.dues)], ["Danışman", l.agent], ["İlan no", String(l.no)],
  ];
  return (
    <Shell o={o} slug={slug}>
      <p style={{ margin: "18px 0 6px" }}><Link href={`/p/${slug}`}>← Bütün ilanlar</Link></p>
      <h2 style={{ fontSize: 28 }}>{l.title}</h2>
      <p className="muted" style={{ margin: "6px 0" }}>{KIND[l.kind]} · {specs(l)}</p>
      <p className="prop" style={{ border: 0, padding: 0, background: "none", display: "block", margin: 0 }}><span className="pr" style={{ fontSize: 30 }}>{priceOf(l)}</span> {l.old_price && <s>{tl(l.old_price)}</s>}</p>
      <div className="grid2" style={{ marginTop: 8 }}>
        <div>
          <div className="facts">{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><span>{k}</span>{v}</div>)}</div>
          {l.description && <p className="pre">{l.description}</p>}
          {l.link && <p><a className="btn ghost" href={l.link} target="_blank" rel="noopener noreferrer nofollow">Fotoğrafları gör</a></p>}
        </div>
        <div className="box" id="istek" style={{ alignSelf: "start" }}>
          <h2>Yerinde görmek ister misin?</h2>
          {sp.tamam ? <div className="note" role="status" style={{ margin: 0 }}><b>İsteğini aldık.</b> {o.name} saati onaylamak için seni arayacak.</div> : <>
            {sp.hata && <p className="err" role="alert">{sp.hata}</p>}
            <form action={request}>
              <input type="hidden" name="slug" value={slug} /><input type="hidden" name="no" value={l.no} />
              <div className="fields">
                <label>Sana uyan gün<input name="date" type="date" required min={today()} max={addDays(today(), 30)} defaultValue={addDays(today(), 1)} /></label>
                <label>Saat<input name="time" type="time" required min="08:00" max="21:00" defaultValue="14:00" /></label>
              </div>
              <Contact extra="Bu taşınmazı görmek için benimle telefon ve WhatsApp üzerinden iletişime geçilmesini kabul ediyorum." />
              <button style={{ width: "100%" }}>Görme isteği gönder</button>
            </form>
            <p className="muted" style={{ marginBottom: 0 }}>Randevu, ofis onaylayınca kesinleşir. Yalnızca yer görmek ücretsizdir.</p>
          </>}
        </div>
      </div>
    </Shell>
  );
}
