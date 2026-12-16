import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Randevu takvimi", "Haftalık takvim, çakışan randevu engeli, geldi / gelmedi takibi. Seans sürelerini hizmete göre ayarla."],
  ["Online randevu sayfası", "Danışanların sana özel bağlantıdan boş saatleri görüp randevu talep etsin. Sen onaylayınca kesinleşsin."],
  ["WhatsApp hatırlatma", "Yarınki randevular için tek tıkla hazır hatırlatma mesajı. Gelmeyen danışan sayısı düşsün."],
  ["Seans notları ve ölçümler", "Her görüşmenin notu, kilo / bel / yağ oranı gelişimi grafikle. Notları yalnızca uzman görür."],
  ["Ödeme ve borç takibi", "Seans ücreti, paket, havale, nakit. Kimin ne kadar borcu var tek bakışta."],
  ["KVKK'ya uygun", "Açık rıza kaydı, danışan verisini dışa aktarma ve tamamen silme, ofisler arası tam veri ayrımı."],
];

const plans = [
  ["Tek uzman", "399 ₺", "1 uzman, sınırsız danışan, online randevu"],
  ["Pro", "699 ₺", "Asistan hesabı, ölçüm grafikleri, raporlar"],
  ["Klinik", "1.499 ₺", "5 uzmana kadar, ortak takvim"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Danışanların, randevuların ve notların tek ekranda</h1>
            <p>Diyetisyen, psikolog ve fizyoterapistler için randevu, seans notu, ölçüm ve ödeme takibi. Ajanda, Excel ve WhatsApp karmaşasına son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugünkü randevular</b>
            <div className="r"><span>10:00 Ayşe K. · Kontrol görüşmesi</span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>11:30 Mert D. · İlk görüşme</span><span>Planlı</span></div>
            <div className="r"><span>15:00 Selin A. · Online talep</span><span style={{ color: "#e8743b" }}>Onay bekliyor</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Ayşe K. · kilo</b>
            <div className="r"><span>82,4 → 76,1 kg</span><span style={{ color: "#1f7a4d" }}>−6,3 kg / 8 hafta</span></div>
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
          © {new Date().getFullYear()} DanışanPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
