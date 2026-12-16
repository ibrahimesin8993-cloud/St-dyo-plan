import type { Macros } from "@/lib/types";

export function MacroCards({ macros, compact = false }: { macros: Macros; compact?: boolean }) {
  const items = [
    { label: "Protein", value: macros.protein, cls: "dot-protein" },
    { label: "Carbs", value: macros.carbs, cls: "dot-carbs" },
    { label: "Fat", value: macros.fat, cls: "dot-fat" },
  ];
  return (
    <div className={`macros${compact ? " macros-compact" : ""}`}>
      {items.map((m) => (
        <div key={m.label} className="macro">
          <span className="macro-label">
            <i className={`dot ${m.cls}`} />
            {m.label}
          </span>
          <span className="macro-value">
            {Math.round(m.value)}
            <small> g</small>
          </span>
        </div>
      ))}
    </div>
  );
}
