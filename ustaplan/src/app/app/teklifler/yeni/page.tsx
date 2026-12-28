import Link from "next/link";
import { requireFirm, type Address, type Material } from "@/lib/firm";
import { UUID } from "@/lib/util";
import { saveQuote } from "../../actions";
import CustomerFields from "../../CustomerFields";
import Flash from "../../Flash";
import QuoteFields from "../QuoteFields";

export default async function YeniTeklif({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, ok = (v?: string) => (v && UUID.test(v) ? v : undefined);
  const { supabase, firm } = await requireFirm();
  const [{ data: cs }, { data: as }, { data: ms }] = await Promise.all([
    supabase.from("customers").select("id,name,phone,company").order("name"),
    supabase.from("addresses").select("*").eq("active", true).order("created_at"),
    supabase.from("materials").select("*").eq("active", true).order("name"),
  ]);
  return (
    <>
      <Flash m={sp.m} />
      <p><Link href="/app/teklifler">← Teklifler</Link></p>
      <h1 style={{ marginBottom: 14 }}>Yeni teklif</h1>
      <form action={saveQuote} key={JSON.stringify(sp)}>
        <CustomerFields
          customers={(cs ?? []).map((c) => ({ id: c.id as string, label: [c.name, c.company, c.phone].filter(Boolean).join(" · ") }))} addresses={(as ?? []) as Address[]}
          districts={(firm.districts ?? "").split(",").map((x) => x.trim()).filter(Boolean)} initial={ok(sp.c)} address={ok(sp.adres)}
        />
        <QuoteFields items={[]} materials={(ms ?? []) as Material[]} firm={firm} title={sp.konu?.slice(0, 100)} />
        <button>Teklifi kaydet</button>
      </form>
    </>
  );
}
