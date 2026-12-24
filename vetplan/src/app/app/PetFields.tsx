import { SPECIES, type Pet } from "@/lib/clinic";

/** Hayvan kartı alanları (yeni hayvan ve düzenleme formlarında ortak) */
export default function PetFields({ p, nameField = "pet_name", required = true }: { p?: Pet; nameField?: string; required?: boolean }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
      <label>Hayvanın adı<input name={nameField} required={required} defaultValue={p?.name} placeholder="Pamuk" /></label>
      <label>Tür
        <select name="species" defaultValue={p?.species ?? "kedi"}>
          {Object.entries(SPECIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label>Irk<input name="breed" defaultValue={p?.breed ?? ""} placeholder="Tekir, Golden..." /></label>
      <label>Cinsiyet
        <select name="sex" defaultValue={p?.sex ?? ""}>
          <option value="">Bilinmiyor</option><option value="disi">Dişi</option><option value="erkek">Erkek</option>
        </select>
      </label>
      <label>Doğum tarihi<input name="birth_date" type="date" defaultValue={p?.birth_date ?? ""} /></label>
      <label>Renk<input name="color" defaultValue={p?.color ?? ""} /></label>
      <label>Mikroçip no<input name="microchip" inputMode="numeric" pattern="[0-9 ]{9,20}" defaultValue={p?.microchip ?? ""} placeholder="15 haneli" /></label>
      <label>Uyarı / not<input name="pet_note" defaultValue={p?.note ?? ""} placeholder="Ör. penisilin alerjisi, ısırabilir" /></label>
      <label className="check" style={{ alignSelf: "center" }}><input type="checkbox" name="neutered" defaultChecked={p?.neutered} /><span>Kısırlaştırılmış</span></label>
    </div>
  );
}
