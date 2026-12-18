import { addNote, deleteNote } from "./actions";

export type Note = { id: string; created_at: string; area: string | null; settings: string | null; before_text: string | null; after_text: string | null; appointment_id: string | null };
export const stamp = (iso: string) => new Date(iso).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" });

export function NoteView({ n, back }: { n: Note; back: string }) {
  return (
    <article>
      <small>
        {stamp(n.created_at)}{n.area ? ` · ${n.area}` : ""}
        <form action={deleteNote} className="inline"><input type="hidden" name="id" value={n.id} /><input type="hidden" name="back" value={back} /><button className="danger" style={{ minHeight: 0, padding: "0 6px", fontSize: 12 }}>sil</button></form>
      </small>
      {n.settings && <div><b>Cihaz ayarı:</b> {n.settings}</div>}
      {n.before_text && <div><b>Öncesi:</b> {n.before_text}</div>}
      {n.after_text && <div><b>Sonrası:</b> {n.after_text}</div>}
    </article>
  );
}

export function NoteForm({ customerId, appointmentId, back }: { customerId: string; appointmentId?: string; back: string }) {
  return (
    <form action={addNote}>
      <input type="hidden" name="customer_id" value={customerId} />
      {appointmentId && <input type="hidden" name="appointment_id" value={appointmentId} />}
      <input type="hidden" name="back" value={back} />
      <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        <label>Bölge<input name="area" placeholder="Ör. bacak, yüz" /></label>
        <label>Cihaz ayarı<input name="settings" placeholder="Ör. 18 J/cm², 12 ms" /></label>
      </div>
      <label>Öncesi<textarea name="before_text" style={{ minHeight: 70 }} placeholder="Cilt durumu, kızarıklık, tüy yoğunluğu..." /></label>
      <label>Sonrası<textarea name="after_text" style={{ minHeight: 70 }} placeholder="Reaksiyon, öneriler, bir sonraki seans için not..." /></label>
      <button>Notu kaydet</button>
    </form>
  );
}
