import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Plaka ile araç kartı", "Plakayı yaz, aracın markası, modeli, kilometresi, şasi numarası ve tüm servis geçmişi önüne gelsin. Lastik oteli notu da burada."],
  ["İş emri", "Araç kabulünde kilometre ve müşteri şikâyeti, ardından parça ve işçilik kalemleri. KDV, iskonto ve toplam kendiliğinden hesaplanır."],
  ["Teklif onayı ve 'aracınız hazır'", "Müşteriye WhatsApp'tan bağlantı gönder; kalemleri görüp tek tıkla onaylasın, aracın durumunu telefondan takip etsin."],
  ["Bakım hatırlatma", "Teslimde sonraki bakım kilometresi ve tarihi kaydedilir. Zamanı gelen araçlar panelde listelenir, tek tıkla WhatsApp hatırlatması."],
  ["Lift / kanal takvimi ve online randevu", "Her lift ya da yıkama alanı ayrı takvim. Müşteri sana özel sayfadan boş saati seçip plakasıyla randevu talep etsin."],
  ["Tahsilat ve KVKK", "Kart, nakit, havale; kimin ne kadar borcu var tek bakışta. Aydınlatma kaydı, müşteri verisini dışa aktarma ve kalıcı silme."],
];

const plans = [
  ["Tek", "399 ₺", "1 kullanıcı, sınırsız araç ve iş emri, online randevu"],
  ["Pro", "749 ₺", "Usta ve danışma hesapları, 6 lifte kadar, bakım hatırlatma"],
  ["Zincir", "1.499 ₺", "20 lifte kadar, birden fazla şube için öncelikli destek"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Araç kabulden teslime, iş emri tek ekranda</h1>
            <p>Oto servis, lastikçi ve oto yıkamalar için plaka ile araç kartı, iş emri, parça ve işçilik, bakım hatırlatma ve online randevu. Kâğıt iş emri, defter ve WhatsApp karmaşasına son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Açık iş emirleri</b>
            <div className="r"><span><span className="plate">34 ABC 123</span> Periyodik bakım</span><span style={{ color: "#b45309" }}>İşlemde</span></div>
            <div className="r"><span><span className="plate">06 DEF 456</span> Ön balata</span><span style={{ color: "#b45309" }}>Parça bekliyor</span></div>
            <div className="r"><span><span className="plate">35 KL 7788</span> Lastik değişimi</span><span style={{ color: "#1f7a4d" }}>Hazır</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Bakımı yaklaşan</b>
            <div className="r"><span>Fiat Egea · 76.000 km</span><span style={{ color: "#c2410c" }}>12 gün kaldı</span></div>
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
          © {new Date().getFullYear()} ServisPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
