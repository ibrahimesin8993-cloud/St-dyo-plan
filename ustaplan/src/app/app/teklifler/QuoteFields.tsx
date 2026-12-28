import type { Firm, Item, Material, Quote } from "@/lib/firm";
import { addDays, today } from "@/lib/util";
import ItemsEditor from "../ItemsEditor";

/** Teklifin konusu, kalemleri ve şartları: yeni teklif ve düzenleme aynı alanları kullanır */
export default function QuoteFields({ q, items, materials, firm, title }: { q?: Quote; items: Item[]; materials: Material[]; firm: Firm; title?: string }) {
  return (
    <>
      <div className="box">
        <h2>Kalemler</h2>
        <label>Teklifin konusu<input name="title" required maxLength={100} defaultValue={q?.title ?? title} placeholder="Ör. Banyo tesisatı yenileme" /></label>
        <ItemsEditor items={items} materials={materials} vat={q?.vat ?? firm.vat} discount={q?.discount ?? 0} />
      </div>
      <div className="box">
        <h2>Şartlar</h2>
        <div className="fields">
          <label>Son geçerlilik günü<input type="date" name="valid_until" required defaultValue={q?.valid_until ?? addDays(today(), firm.quote_days)} /></label>
          <label>İş kaç gün sürer<input type="number" name="days" min={1} max={60} required defaultValue={q?.days ?? 1} /></label>
          <label>İşçilik garantisi (ay)<input type="number" name="warranty_months" min={0} max={120} required defaultValue={q?.warranty_months ?? firm.warranty_months} /></label>
        </div>
        <label>Müşteriye not<textarea name="note" maxLength={1000} defaultValue={q?.note ?? ""} placeholder="Ör. Seramik müşteriden, moloz nakli dahil." /></label>
      </div>
    </>
  );
}
