import Link from "next/link";
import { PLANS } from "@/lib/plans";
import Logo from "./Logo";

const features = [
  ["Yeni ev geldi, kim arıyordu?", "Bölge, oda sayısı, bütçe ve metrekareye göre uyan müşteriler kendiliğinden sıralanır. Bütçeyi biraz aşanı da \"yakın\" diye gösterir."],
  ["Çakışmayan gösterim takvimi", "Bir danışmana aynı saatte iki gösterim, bir daireye aynı anda iki müşteri yazılamaz. Randevu hatırlatması WhatsApp'tan gider."],
  ["Gösterme belgesi hazır", "Yetki belgesi numaran, ada parsel ve müşteri adıyla dolu gelir; yazdırıp imzalatırsın."],
  ["Yetkisi biten ilan yayında kalmaz", "Yetkilendirme süresi dolan portföy online sayfandan kendiliğinden kalkar. Bitmeden 15 gün önce panelde uyarır."],
  ["Mal sahibine cevap hazır", "\"Evimi kaç kişi gezdi?\" sorusunun cevabı mal sahibinin kendi sayfasında: gönderilen, gezen ve beğenen sayısı."],
  ["Müşteri danışmanda kalır", "Danışman yalnızca kendi müşterisini görür, aynı telefon iki kez kaydedilemez. Hizmet bedeli ve danışman payı yönetimde."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Doğru evi doğru müşteriye ilk sen götür</h1>
            <p>Emlak ofisleri için portföy, müşteri talebi, yer gösterme ve hizmet bedeli takibi. Portföyü gir, kimin aradığını EmlakPlan söylesin.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Portföy 104 · Moda&apos;da 2+1, 95 m²</b>
            <div className="r"><span>Satılık</span><b>8.750.000 ₺</b></div>
            <b style={{ display: "block", marginTop: 14 }}>Bu evi arayanlar</b>
            <div className="r"><span>Elif K. · en çok 9.000.000 ₺</span><span style={{ color: "#1d7a46" }}>Tam uyuyor</span></div>
            <div className="r"><span>Serkan T. · en çok 8.900.000 ₺</span><span style={{ color: "#1d7a46" }}>Tam uyuyor</span></div>
            <div className="r"><span>Nur A. · en çok 8.200.000 ₺</span><span style={{ color: "#8a5a00" }}>%7 üstünde</span></div>
            <div className="r"><span>Gösterim · Cumartesi 14:00</span><span>Elif K.</span></div>
            <p style={{ fontSize: 12, color: "#666", margin: "8px 0 0" }}>Örnek görünüm</p>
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
          {PLANS.map((p) => (
            <div key={p.id} className={p.id === "pro" ? "hl" : ""}>
              <h3>{p.name}</h3><b>{p.price}<span className="muted"> /ay</span></b><p className="muted">{p.text}</p>
              <Link className={p.id === "pro" ? "btn" : "btn ghost"} href="/giris?mod=kayit">Ücretsiz başla</Link>
            </div>
          ))}
        </div>
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz.</p>
      </div>
      <footer>
        <div className="wrap">
          © {new Date().getFullYear()} EmlakPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
