import Link from "next/link";
import { requireFirm, type Address, type Service, type Team } from "@/lib/firm";
import { UUID, isDate, isTime, today } from "@/lib/util";
import Flash from "../Flash";
import JobForm from "./JobForm";

export default async function Yeni({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, firm } = await requireFirm();
  const [{ data: cs }, { data: as }, { data: ss }, { data: ts }] = await Promise.all([
    supabase.from("customers").select("id,name,phone,company").order("name"),
    supabase.from("addresses").select("*").eq("active", true).order("created_at"),
    supabase.from("services").select("*").eq("active", true).order("sort").order("name"),
    supabase.from("teams").select("*").eq("active", true).order("sort").order("name"),
  ]);
  const customers = (cs ?? []).map((c) => ({ id: c.id as string, label: [c.name, c.company, c.phone].filter(Boolean).join(" · ") }));
  const day = isDate(sp.gun) ? sp.gun : today(), time = isTime(sp.saat) ? sp.saat : firm.work_start.slice(0, 5);
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href={`/app/takvim?d=${day}`}>← Haftalık plan</Link></p>
      <h1 style={{ marginBottom: 14 }}>Yeni iş</h1>
      {!ts?.length && <p className="note warn">Önce <Link href="/app/ekipler">Ekipler</Link> sayfasından en az bir ekip ekle.</p>}
      <JobForm
        key={JSON.stringify(sp)} customers={customers} addresses={(as ?? []) as Address[]} services={(ss ?? []) as Service[]} teams={(ts ?? []) as Team[]}
        districts={(firm.districts ?? "").split(",").map((x) => x.trim()).filter(Boolean)}
        initial={{ customer: sp.c && UUID.test(sp.c) ? sp.c : undefined, day, time, team: sp.ekip === "yok" ? "" : sp.ekip, repeat: sp.tekrar === "1" }}
      />
    </>
  );
}
