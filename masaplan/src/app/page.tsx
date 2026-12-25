import Link from "next/link";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Bütün akşam tek bakışta", "Her masa bir satır, saatler yan yana. Hangi masa kaçta boşalıyor, mutfağa saat kaçta kaç kişi yükleniyor, hepsi aynı ekranda. Aynı masaya iki rezervasyon girilemez."],
  ["Instagram'dan masa ayırtsınlar", "Misafir kişi sayısını, günü ve boş saati seçer; gruba uyan en küçük masa kendiliğinden ayrılır. Servis ortasında telefona koşmazsın."],
  ["Gelmeyeni unutma", "Kim kaç kez gelmedi, kaç sandalye boş kaldı, kapora yandı mı? Alışkanlık yapanın online rezervasyonu kendiliğinden onaylanmaz, sana sorulur."],
  ["WhatsApp'tan teyit", "Yarının misafirine tek tıkla hazır mesaj. Bağlantıdan \"geliyorum\" der ya da iptal eder, masa hemen boşalır. Mesaj başına ücret yok."],
  ["Kalabalık masaya kapora", "Kaç kişiden sonra, kişi başı kaç lira isteyeceğine sen karar ver. Havale gelince onayla; tutar hesaptan düşer."],
  ["Gece ikide de aynı gün", "Meyhanede 00:30 rezervasyonu doğru akşamın planında durur. Kapıdan gelen misafiri iki dokunuşla oturt, sıradaki rezervasyona kaç dakika kaldığını gör."],
];

const Bar = ({ l, w, c = "", children }: { l: number; w: number; c?: string; children: React.ReactNode }) => <span className={`bar-r ${c}`} style={{ left: `${l}%`, width: `${w}%` }}>{children}</span>;

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Rezerve yazıp boş kalan masa olmasın</h1>
            <p>Restoran, kafe ve meyhaneler için masa planı, online rezervasyon ve gelmeyen misafir takibi. Rezervasyon defterini kapat, akşamı ekrandan yönet.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Masa planı önizlemesi">
            <b>Cumartesi akşamı</b>
            <div className="plan"><div className="in">
              <div className="ln"><div className="nm" /><div className="hd">{["19:00", "20:00", "21:00", "22:00", "23:00"].map((h) => <div key={h}>{h}</div>)}</div></div>
              <div className="ln"><div className="nm">M1</div><div className="tr"><Bar l={0} w={42} c="oturdu">Defne · 2 kişi</Bar><Bar l={50} w={40}>Okan · 4 kişi ✓</Bar></div></div>
              <div className="ln"><div className="nm">M2</div><div className="tr"><Bar l={20} w={50}>Selin · 4 kişi ✓</Bar></div></div>
              <div className="ln"><div className="nm">M3</div><div className="tr"><Bar l={30} w={60}>Barış · 6 kişi</Bar></div></div>
              <div className="ln"><div className="nm">U1</div><div className="tr"><Bar l={20} w={76} c="talep">Kapora bekleniyor · 12 kişi</Bar></div></div>
            </div></div>
            <p style={{ fontSize: 12, color: "#6b5860", margin: "10px 0 0" }}>Örnek görünüm. ✓ misafir geleceğini bildirdi.</p>
          </div>
        </div>
      </section>
      <div className="wrap">
        <div className="feat">{features.map(([t, d]) => <div key={t}><h3>{t}</h3><p className="muted">{d}</p></div>)}</div>
        <h2 style={{ fontSize: 30, marginBottom: 16 }} id="fiyat">Fiyatlar</h2>
        <div className="price">
          {PLANS.map((p) => (
            <div key={p.id} className={p.id === "pro" ? "hl" : ""}>
              <h3>{p.name}</h3><b>{p.price}<span className="muted"> /ay</span></b><p className="muted">{p.text}</p>
              <Link className={p.id === "pro" ? "btn" : "btn ghost"} href="/giris?mod=kayit">Ücretsiz başla</Link>
            </div>
          ))}
        </div>
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz. Rezervasyon ya da kişi başı komisyon alınmaz.</p>
      </div>
      <footer>
        <div className="wrap">© {new Date().getFullYear()} MasaPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
