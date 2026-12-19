import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Hayvan kartı", "Sahip ve hayvanları tek kartta: tür, ırk, yaş, kısırlaştırma, mikroçip, alerji ve huy uyarıları. Çip numarasıyla arama."],
  ["Aşı takvimi ve hatırlatma", "Aşı yapılınca sonraki doz kendiliğinden planlanır. Zamanı gelen ve geciken aşılar listede, sahibine tek tıkla WhatsApp mesajı."],
  ["Muayene notu", "Şikâyet, bulgu, tanı, tedavi; kilo ve ateş. Kilo gelişimi grafikle. Notları yalnızca hekim görür."],
  ["Hekim + kuaför takvimi", "Muayene ve pet kuaför randevuları ayrı takvimde, aynı anda çakışmadan. Haftalık görünüm, geldi / gelmedi takibi."],
  ["Online randevu sayfası", "Hayvan sahipleri sana özel bağlantıdan boş saati seçip hayvanı için talep göndersin. Sen onaylayınca kesinleşsin."],
  ["Ödeme, borç ve KVKK", "Veresiye ve borç takibi, aylık tahsilat. Sahip verisini dışa aktarma ve kalıcı silme, klinikler arası tam veri ayrımı."],
];

const plans = [
  ["Muayenehane", "449 ₺", "1 hekim, sınırsız hayvan kaydı, aşı takvimi, online randevu"],
  ["Klinik", "849 ₺", "3 kullanıcıya kadar, hekim + kuaför takvimi, resepsiyon hesabı"],
  ["Hastane", "1.499 ₺", "10 kullanıcıya kadar, çoklu hekim, öncelikli destek"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Patili hastaların, aşıları ve randevuları tek ekranda</h1>
            <p>Veteriner klinikleri ve pet kuaförler için hayvan kartı, aşı takvimi, muayene notu, randevu ve borç takibi. Defter, Excel ve unutulan aşı hatırlatmalarına son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugünkü randevular</b>
            <div className="r"><span>10:00 🐈 Pamuk · Karma aşı</span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>11:30 🐕 Karamel · Genel muayene</span><span>Planlı</span></div>
            <div className="r"><span>14:00 🐕 Zeytin · Banyo + tıraş ✂</span><span style={{ color: "#0e8f83" }}>Onay bekliyor</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Aşısı yaklaşanlar</b>
            <div className="r"><span>🐈 Tarçın · Kuduz aşısı · 23 Ara</span><span style={{ color: "#1f9d55" }}>WhatsApp ile hatırlat</span></div>
            <div className="r"><span>🐕 Paşa · Karma aşı · 3 gün gecikti</span><span style={{ color: "#c0392b" }}>Gecikti</span></div>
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
          © {new Date().getFullYear()} VetPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
