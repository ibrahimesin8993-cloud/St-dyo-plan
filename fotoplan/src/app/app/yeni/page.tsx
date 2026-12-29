import Link from "next/link";
import { SHOOT, requireStudio, type Leave, type Package, type Resource, type Shoot } from "@/lib/studio";
import { UUID, addDays, at, isDate, today } from "@/lib/util";
import Flash from "../Flash";
import ShootForm from "./ShootForm";

export default async function Yeni({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, ok = (v?: string) => (v && UUID.test(v) ? v : undefined), day = isDate(sp.gun) ? sp.gun : today();
  const { supabase, studio } = await requireStudio();
  await supabase.rpc("expire_holds", { p_studio: studio.id });
  const [{ data: cs }, { data: ks }, { data: rs }, { data: near }, { data: ls }] = await Promise.all([
    supabase.from("customers").select("id,name,partner,phone").order("name"),
    supabase.from("packages").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("resources").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("shoots").select(SHOOT).in("status", ["talep", "planli"]).gte("busy_until", at(addDays(today(), -1), "00:00")),
    supabase.from("leaves").select("*").gte("ends", today()),
  ]);
  const customers = (cs ?? []).map((c) => ({ id: c.id as string, label: [[c.name, c.partner].filter(Boolean).join(" ve "), c.phone].filter(Boolean).join(" · ") })), all = (rs ?? []) as Resource[];
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/takvim?ay=${day.slice(0, 7)}`}>← Takvim</Link></p>
      <h1 style={{ marginBottom: 14 }}>Yeni çekim</h1>
      {!all.some((r) => r.kind === "kisi") && <p className="note warn">Ekip boş. Çakışmaların yakalanması için önce <Link href="/app/ekip">Ekip ve salon</Link> sayfasından kişileri ekle.</p>}
      <ShootForm
        key={JSON.stringify(sp)} customers={customers} packages={(ks ?? []) as Package[]} all={all} leaves={(ls ?? []) as Leave[]} gap={studio.gap_min} today={today()} initial={{ customer: ok(sp.c), day, crew: ok(sp.ekip) }}
        shoots={((near ?? []) as Shoot[]).map((x) => ({ id: x.id, starts_at: x.starts_at, minutes: x.minutes, busy_until: x.busy_until, status: x.status, shoot_crew: x.shoot_crew }))}
      />
    </>
  );
}
