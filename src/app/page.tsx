import Link from "next/link";

const features = [
  ["Ders paketleri", "8 ders, 12 ders, aylık sınırsız. Üyeye sat, kalan ders hakkı otomatik düşsün."],
  ["Rezervasyon ve bekleme listesi", "Reformer kontenjanı dolunca bekleme listesi. İptalde sıradaki üye otomatik derse alınır."],
  ["Ödeme ve borç takibi", "Kart, nakit, havale. Kimin ne kadar borcu var tek bakışta."],
  ["Panel", "Bugünkü dersler, doluluk, paketi bitmek üzere olan üyeler, ayın tahsilatı."],
  ["Her yerden erişim", "Telefon, tablet, bilgisayar. Kurulum yok, tarayıcıdan açılır."],
  ["Verileriniz güvende", "Her stüdyonun verisi ayrı tutulur, başka stüdyolar göremez."],
];

const plans = [
  ["Başlangıç", "499 ₺", "Tek eğitmen, 60 üyeye kadar"],
  ["Stüdyo", "999 ₺", "5 eğitmen, sınırsız üye"],
  ["Şube", "1.999 ₺", "Birden fazla şube, raporlar"],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Link href="/" className="logo">Stüdyo<b>Plan</b></Link>
            <h1 style={{ marginTop: 28 }}>Stüdyonu Excel ve WhatsApp yerine tek ekrandan yönet</h1>
            <p>Pilates, yoga ve butik fitness stüdyoları için üyelik, ders paketi, rezervasyon ve ödeme takibi.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugünkü dersler</b>
            <div className="r"><span>09:00 Reformer başlangıç · Elif</span><span>6/6 dolu</span></div>
            <div className="r"><span>18:30 Mat pilates · Can</span><span>8/12</span></div>
            <div className="r"><span>19:30 Yoga flow · Deniz</span><span>4/10</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Paketi bitmek üzere</b>
            <div className="r"><span>Ece Şahin · 8 ders</span><span>1 ders kaldı</span></div>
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
          © {new Date().getFullYear()} StüdyoPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
