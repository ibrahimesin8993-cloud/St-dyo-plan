/** Tanıtımdaki kontak baskı: müşterinin yağlı kalemle seçtiği kareler */
const Couple = ({ x = 60, s = 1 }: { x?: number; s?: number }) => (
  <g transform={`translate(${x} 80) scale(${s})`} fill="#15171a"><circle cx="-7" cy="-37" r="5" /><path d="M-13 0V-26q0-5 6-5t6 5V0z" /><circle cx="6" cy="-34" r="4.6" /><path d="M1-20q0-8 5-8t5 8l7 20H-3z" fill="#f4f4f2" /></g>
);
const SCENES = [
  <g key="a"><rect width="120" height="80" fill="#c9cbca" /><circle cx="86" cy="30" r="13" fill="#f6f6f4" /><path d="M0 62 34 40l22 15 26-20 38 26v19H0z" fill="#8d9191" /><path d="M0 70h120v10H0z" fill="#4c5051" /><Couple x={44} s={0.95} /></g>,
  <g key="b"><rect width="120" height="80" fill="#6d7172" /><g fill="none" stroke="#f2f2f0" strokeWidth="5"><circle cx="50" cy="44" r="17" /><circle cx="71" cy="40" r="14" stroke="#d1d3d2" /></g><path d="m71 18 5 6-5 5-5-5z" fill="#fff" /></g>,
  <g key="c"><rect width="120" height="80" fill="#2f3335" />{[14, 34, 54, 74, 94, 110].map((x, i) => <circle key={x} cx={x} cy={12 + (i % 2) * 7} r="3.4" fill="#f6f3e4" />)}<path d="M0 8q30 16 60 6t60 4" fill="none" stroke="#9b9f9f" /><ellipse cx="60" cy="78" rx="46" ry="7" fill="#6d7172" /><Couple x={60} s={1.15} /></g>,
  <g key="d"><rect width="120" height="80" fill="#dfe0de" /><path d="M60 44 48 80h24z" fill="#5e6364" /><g fill="#f8f8f6" stroke="#8d9191"><circle cx="48" cy="34" r="11" /><circle cx="70" cy="32" r="12" /><circle cx="59" cy="22" r="11" /><circle cx="60" cy="41" r="10" /></g></g>,
  <g key="e"><rect width="120" height="80" fill="#9da1a1" /><path d="M36 80V34a24 24 0 0 1 48 0v46z" fill="#e9eae8" /><path d="M44 80V36a16 16 0 0 1 32 0v44z" fill="#c9cbca" /><Couple x={60} s={0.9} /></g>,
  <g key="f"><rect width="120" height="80" fill="#bfc2c1" /><path d="M0 56h120v24H0z" fill="#767b7c" /><path d="M0 60q15-5 30 0t30 0 30 0 30 0" fill="none" stroke="#e9eae8" strokeWidth="2" /><path d="M78 56V24l22 32z" fill="#f4f4f2" /><path d="M72 58h34l-6 8H78z" fill="#2f3335" /></g>,
];
const PICKS: Record<number, "o" | "x"> = { 0: "o", 5: "x", 6: "o", 10: "o" };
const ORDER = [0, 3, 1, 4, 2, 5, 4, 0, 5, 1, 2, 3];
export default function ContactSheet() {
  return (
    <figure className="sheet" aria-label="Müşterinin seçtiği kareler işaretlenmiş kontak baskı">
      {[0, 1, 2].map((r) => (
        <div className="strip" key={r}>
          {[0, 1, 2, 3].map((c) => {
            const n = r * 4 + c;
            return (
              <div key={c}>
                <svg viewBox="0 0 120 80" aria-hidden="true">{SCENES[ORDER[n]]}
                  {PICKS[n] === "o" && <path d="M16 46C10 16 50 4 78 9s38 30 20 50-72 18-82-10c-3-10 2-20 10-26" fill="none" stroke="#e5372a" strokeWidth="4.5" strokeLinecap="round" />}
                  {PICKS[n] === "x" && <path d="m30 16 60 48M88 14 32 66" fill="none" stroke="#e5372a" strokeWidth="4.5" strokeLinecap="round" />}
                </svg>
                <span>{n + 12}</span><span>▸ {n + 12}A</span>
              </div>
            );
          })}
        </div>
      ))}
      <figcaption><b>Elif ve Mert, düğün</b><span>3 / 50 fotoğraf seçildi. Örnek görünüm.</span></figcaption>
    </figure>
  );
}
