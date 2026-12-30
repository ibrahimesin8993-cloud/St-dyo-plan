/** Tanıtımdaki duvar takvimi yaprağı: büronun bir günü */
const ROWS: [string, string, string][] = [
  ["10.20", "Duruşma", "Ankara 4. İş Mahkemesi"],
  ["Son gün", "KDV beyannamesi", "14 müvekkil, 3'ü bekliyor"],
  ["Son gün", "İstinaf dilekçesi", "Tebliğ 14 Ocak, 2 hafta"],
  ["15.00", "Görüşme", "Şirket kuruluşu"],
];
export default function CalendarLeaf() {
  return (
    <figure className="leaf" aria-label="Büronun bir gününü gösteren takvim yaprağı, örnek görünüm">
      <div className="pad" aria-hidden="true"><i /><i /></div>
      <div className="paper">
        <div className="lead"><span>2027</span><span>Ocak</span><span>4. hafta</span></div>
        <b className="num">28</b>
        <p className="wday">Perşembe</p>
        <ul>{ROWS.map(([a, b, c]) => <li key={b}><span>{a}</span><span><b>{b}</b>{c}</span></li>)}</ul>
        <figcaption>Örnek görünüm. Yarın: evrakı eksik 2 müvekkile hatırlatma.</figcaption>
      </div>
    </figure>
  );
}
