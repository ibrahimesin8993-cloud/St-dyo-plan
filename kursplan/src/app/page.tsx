import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Sınıf ve grup programı", "Haftalık ders programı, öğretmen, gün-saat, kontenjan ve doluluk. Birebir özel dersler için de çalışır."],
  ["Tek tıkla yoklama", "Geldi, geç kaldı, izinli, gelmedi. İşlenen konu ve ödevi aynı ekrandan yaz, devamsızlık oranını gör."],
  ["Veliye WhatsApp", "Gelmeyen öğrencinin velisine, ödevi ve konuyu velilere, geciken ödemeyi hatırlatmaya hazır mesajla tek tık."],
  ["Aylık taksit takibi", "Öğrenciye 9 ya da 12 taksitlik plan oluştur. Kimin taksidi gecikti, bu ay ne kadar tahsilat bekliyorsun, tek bakışta."],
  ["Online ön kayıt sayfası", "Veliler açık grupları, saatleri, ücreti ve boş yer sayısını görüp ön kayıt bırakır. Sen onaylayınca öğrenci gruba yazılır."],
  ["KVKK'ya uygun", "Veli onayı kaydı, öğrenci verisini dışa aktarma ve kalıcı silme, kurumlar arası tam veri ayrımı."],
];

const plans = [
  ["Özel ders", "249 ₺", "Tek öğretmen, 30 öğrenciye kadar"],
  ["Kurs", "599 ₺", "200 öğrenciye kadar, ön kayıt sayfası, 3 kullanıcı"],
  ["Kurum", "1.199 ₺", "Sınırsız öğrenci ve kullanıcı"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Öğrenciler, yoklama ve taksitler tek ekranda</h1>
            <p>Kurs merkezleri, etüt merkezleri, dil ve müzik kursları ile özel ders veren öğretmenler için. Defter, Excel ve veli WhatsApp gruplarındaki karmaşaya son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugün · 8. sınıf LGS Matematik</b>
            <div className="r"><span>Elif Y.</span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>Emre K.</span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>Deniz A.</span><span style={{ color: "#c0392b" }}>Gelmedi · veliye bildir</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Gecikmiş taksitler</b>
            <div className="r"><span>Deniz A. · Kasım taksiti</span><span style={{ color: "#c2410c" }}>2.500 ₺ · hatırlat</span></div>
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
          © {new Date().getFullYear()} KursPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
