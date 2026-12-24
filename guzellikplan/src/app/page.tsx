import Link from "next/link";
import Logo from "./Logo";

const features = [
  ["Oda ve cihaz takvimi", "Lazer cihazı, bakım odası, kabin... Her biri ayrı takvim. Aynı cihaza aynı saate iki randevu verilmez, farklı odalarda aynı anda çalışılır."],
  ["Seans paketleri", "8 seans lazer, 4 seans cilt bakımı gibi paketleri sat. Kaç seans yapıldı, kaç kaldı tek bakışta; müşteri geldiğinde seans kendiliğinden düşer."],
  ["Online randevu sayfası", "Müşterilerin Instagram'daki bağlantından hizmeti seçip boş saatleri görsün, talep göndersin. Sen onaylayınca kesinleşsin."],
  ["WhatsApp hatırlatma", "Yarınki randevular için tek tıkla hazır mesaj, paketin kaçıncı seansı olduğu da yazar. Paketi bitenlere yenileme teklifi gönder."],
  ["Öncesi / sonrası notları", "Cilt tipi, alerji, bölge, cihaz ayarı (J/cm²), uygulama öncesi ve sonrası gözlem. Bu notları yalnızca uzman görür, resepsiyon göremez."],
  ["Ödeme, borç ve KVKK", "Paket taksitleri, nakit, kart, havale; kimin ne kadar borcu var. Açık rıza kaydı, müşteri verisini dışa aktarma ve tamamen silme."],
];

const plans = [
  ["Tek oda", "349 ₺", "1 oda / cihaz, sınırsız müşteri, paket takibi, online randevu"],
  ["Pro", "699 ₺", "4 oda / cihaza kadar, resepsiyon hesabı, cilt profili ve uygulama notları"],
  ["Merkez", "1.299 ₺", "Sınırsız oda / cihaz, birden çok uzman, öncelikli destek"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Randevular, seans paketleri ve müşteri kartları tek ekranda</h1>
            <p>Güzellik merkezi, lazer epilasyon ve cilt bakım salonları için oda / cihaz takvimi, paket seans takibi, online randevu ve ödeme. Ajanda, defter ve WhatsApp karmaşasına son.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugünkü randevular</b>
            <div className="r"><span>10:00 Elif K. · Lazer tüm bacak <small>(Lazer 1)</small></span><span style={{ color: "#1f7a4d" }}>Geldi</span></div>
            <div className="r"><span>10:30 Zeynep A. · Hydrafacial <small>(Bakım odası)</small></span><span>Planlı</span></div>
            <div className="r"><span>14:00 Burcu T. · Online talep</span><span style={{ color: "#c2477a" }}>Onay bekliyor</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Elif K. · 8 seans lazer paketi</b>
            <div className="r"><span>●●●●●○○○</span><span>5/8 seans · 3 kaldı</span></div>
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
          © {new Date().getFullYear()} GüzellikPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
