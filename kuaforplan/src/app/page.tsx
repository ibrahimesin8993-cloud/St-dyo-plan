import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Personel bazlı takvim", "Her ustanın kendi sütunu. Aynı ustaya çakışan randevu verilemez, izin günleri ayrı ayrı ayarlanır."],
  ["Online randevu sayfası", "Müşterin bağlantından hizmeti ve ustayı seçsin (ya da \"fark etmez\" desin), boş saati görüp talep göndersin. Sen onaylayınca kesinleşir."],
  ["WhatsApp hatırlatma", "Yarınki randevular için tek tıkla hazır hatırlatma mesajı. Boş kalan koltuk sayısı düşsün."],
  ["Prim hesabı", "Ay sonunda her personelin yaptığı işler, cirosu ve prim tutarı hazır. Hesap makinesine gerek yok."],
  ["Sadakat kartı", "\"10 gelişte 1 fön bizden\" gibi kampanyanı tanımla. Müşteri kartında kaç ziyareti kaldığı otomatik görünür."],
  ["Veresiye ve KVKK", "Kimin ne kadar borcu var tek bakışta. Müşteri verisini dışa aktarma ve kalıcı silme, salonlar arası tam veri ayrımı."],
];

const plans = [
  ["Tek koltuk", "299 ₺", "1 personel, sınırsız müşteri, online randevu"],
  ["Salon", "549 ₺", "5 personele kadar, prim raporu, sadakat kartı"],
  ["Büyük salon", "999 ₺", "Sınırsız personel, çalışan hesapları, öncelikli destek"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Koltuklar dolu, randevular düzenli, primler hazır</h1>
            <p>Kuaför ve berberler için personel bazlı randevu defteri, online randevu, WhatsApp hatırlatma, prim ve sadakat takibi. Defter, ajanda ve telefon trafiğine son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugün · Ayşe Usta</b>
            <div className="r"><span>10:00 Elif K. · Fön</span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>11:00 Derya M. · Dip boya</span><span>Planlı</span></div>
            <div className="r"><span>14:30 Online talep · Kesim</span><span style={{ color: "#c2185b" }}>Onay bekliyor</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Aralık primi</b>
            <div className="r"><span>Ayşe · 64 iş · 38.400 ₺ ciro</span><span style={{ color: "#1f7a4d" }}>%30 → 11.520 ₺</span></div>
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
          © {new Date().getFullYear()} KuaförPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
