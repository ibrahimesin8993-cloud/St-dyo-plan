import type { DutyType } from "@/lib/office";
import { EVERY } from "@/lib/util";

/** Müvekkilin verdiği beyannameler. chosen yoksa büronun önerileri işaretli gelir. */
export function DutyPicks({ list, chosen }: { list: DutyType[]; chosen?: string[] }) {
  return (
    <fieldset className="pick"><legend>Hangi beyannameleri veriyor?</legend>
      {list.map((t) => <label key={t.id}><input type="checkbox" name="duty" value={t.id} defaultChecked={chosen ? chosen.includes(t.id) : t.suggest} /><span>{t.name} <small>{t.who === "hepsi" ? EVERY[t.period].toLocaleLowerCase("tr") : t.who === "tuzel" ? "şirket" : "şahıs"}</small></span></label>)}
    </fieldset>
  );
}
