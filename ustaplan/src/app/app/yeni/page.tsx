import Link from "next/link";
import { requireFirm, type Address, type Device, type Job, type Service, type Team } from "@/lib/firm";
import { UUID, fdate, isDate, isTime, localDate, today } from "@/lib/util";
import Flash from "../Flash";
import JobForm, { type Initial } from "./JobForm";

export default async function Yeni({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, ok = (v?: string) => (v && UUID.test(v) ? v : undefined);
  const { supabase, firm } = await requireFirm();
  const none = Promise.resolve({ data: null });
  const [{ data: cs }, { data: as }, { data: ss }, { data: ts }, { data: dv }, { data: wj }] = await Promise.all([
    supabase.from("customers").select("id,name,phone,company").order("name"),
    supabase.from("addresses").select("*").eq("active", true).order("created_at"),
    supabase.from("services").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("teams").select("*").eq("active", true).order("sort").order("name"),
    ok(sp.cihaz) ? supabase.from("devices").select("*").eq("id", sp.cihaz!).maybeSingle() : none,
    ok(sp.garanti) ? supabase.from("jobs").select("*").eq("id", sp.garanti!).maybeSingle() : none,
  ]);
  const customers = (cs ?? []).map((c) => ({ id: c.id as string, label: [c.name, c.company, c.phone].filter(Boolean).join(" · ") }));
  const day = isDate(sp.gun) ? sp.gun : today(), time = isTime(sp.saat) ? sp.saat : firm.work_start.slice(0, 5), device = dv as Device | null, old = wj as Job | null;
  const initial: Initial = { customer: ok(sp.c), address: ok(sp.adres), day, time, team: ok(sp.ekip) };
  if (device) Object.assign(initial, { customer: device.customer_id, address: device.address_id, title: `Bakım: ${device.name}`.slice(0, 100), device: device.id });
  if (old) Object.assign(initial, { customer: old.customer_id, address: old.address_id, title: `Garanti: ${old.title}`.slice(0, 100), note: old.claim_note ?? undefined, warranty: old.id, device: old.device_id ?? undefined, team: old.team_id ?? undefined });
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/takvim?d=${day}`}>← Takvim</Link></p>
      <div className="row"><h1>{old ? "Garanti işi" : device ? "Bakım işi" : "Yeni iş"}</h1>{!old && !device && <Link className="btn ghost" href="/app/teklifler/yeni">Bunun yerine teklif hazırla</Link>}</div>
      {old && <p className="note">{fdate(old.finished_at ? localDate(old.finished_at) : null)} tarihinde biten <Link href={`/app/is/${old.id}`}>{old.title}</Link> işinin garantisi kapsamında. Tutar 0 gelir; ekibin kullandığı malzeme hesaba yazılmaz, yalnızca stoktan düşer.</p>}
      {!ts?.length && <p className="note warn">Önce <Link href="/app/ekipler">Ekipler</Link> sayfasından en az bir ekip ekle.</p>}
      <JobForm
        key={JSON.stringify(sp)} customers={customers} addresses={(as ?? []) as Address[]} services={(ss ?? []) as Service[]} teams={(ts ?? []) as Team[]}
        districts={(firm.districts ?? "").split(",").map((x) => x.trim()).filter(Boolean)} initial={initial}
      />
    </>
  );
}
