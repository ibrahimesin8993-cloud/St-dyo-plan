import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Saha takvimi", "Her saha ve kort ayrı sütunda, saat saat. Aynı saate çift rezervasyon girilemez; boş saate tıkla, rezervasyonu yaz."],
  ["Abonman takımlar", "Her salı 21:00'de gelen takımı bir kez gir, 8 hafta takvime kendiliğinden işlensin. Dolu haftalar atlanır, tek tuşla uzat."],
  ["Kapora takibi", "Online talepte kapora istenir; havale gelince \"kapora alındı\" de, rezervasyon kesinleşsin. Gelmeyen takımın kaporası yanar."],
  ["Online rezervasyon sayfası", "Oyuncular boş saatleri görüp telefon açmadan talep gönderir. Instagram ve Google profiline bağlantını koy."],
  ["WhatsApp hatırlatma", "Yarınki maçlar ve kapora isteği için hazır mesaj, tek tık. API ücreti yok."],
  ["Gündüz / akşam fiyatı", "Işıklı saatler için ayrı fiyat, tahsilat ve borç takibi, aylık kart / nakit / havale raporu."],
];

const plans = [
  ["Tek saha", "349 ₺", "1 saha veya kort, online rezervasyon, abonman, kapora takibi"],
  ["Pro", "649 ₺", "4 sahaya kadar, personel hesabı, raporlar"],
  ["Tesis", "1.199 ₺", "Sınırsız saha ve kort, birden çok spor dalı"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Sahan dolsun, telefonun sussun</h1>
            <p>Halı saha, tenis ve padel kortları için saatlik rezervasyon, abonman takımlar ve kapora takibi. Defter, Excel ve WhatsApp karmaşasına son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bu akşam · 1. Saha</b>
            <div className="r"><span>20:00 Kartallar FC · abonman</span><span style={{ color: "#1d7a46" }}>Planlı</span></div>
            <div className="r"><span>21:00 Perşembe Tayfa</span><span style={{ color: "#1d7a46" }}>Kapora alındı</span></div>
            <div className="r"><span>22:00 Online talep · Mert D.</span><span style={{ color: "#b45309" }}>Kapora bekleniyor</span></div>
            <div className="r"><span>23:00</span><span style={{ color: "#888" }}>Boş</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Bugün doluluk</b>
            <div className="r"><span>2 saha · 15 saatin 11&apos;i dolu</span><span style={{ color: "#1d7a46" }}>%73</span></div>
            <p style={{ fontSize: 12, color: "#888", margin: "8px 0 0" }}>Örnek görünüm</p>
          </div>
        </div>
      </section>
      <div className="wrap">
        <div className="feat">
          {features.map(([t, d]) => (
            <div key={t}><h3>{t}</h3><p className="muted">{d}</p></div>
          ))}
        </div>
        <h2 style={{ fontSize: 30, marginBottom: 16 }} id="fiyat">Fiyatlar</h2>
        <div className="price">
          {plans.map(([n, p, d], i) => (
            <div key={n} className={i === 1 ? "hl" : ""}>
              <h3>{n}</h3><b>{p}<span className="muted"> /ay</span></b><p className="muted">{d}</p>
              <Link className={i === 1 ? "btn" : "btn ghost"} href="/giris?mod=kayit">Ücretsiz başla</Link>
            </div>
          ))}
        </div>
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz.</p>
      </div>
      <footer>
        <div className="wrap">
          © {new Date().getFullYear()} SahaPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
