import Link from "next/link";
import { PLANS } from "@/lib/plans";
import Logo from "./Logo";

const features = [
  ["Bir dakikada yoklama", "Sınıf açılınca herkes \"Geldi\" seçili gelir, öğretmen yalnızca gelmeyenleri değiştirir. Gelmeyen çocuğun velisine tek tıkla sor."],
  ["Güvenli teslim", "Çocuğu kimlerin alabileceği kartında yazılı. Yetkisi olmayan birine teslim kaydedilemez; kim, saat kaçta aldı belli olur."],
  ["Gün raporu", "Ne kadar yedi, kaç dakika uyudu, bugün ne yaptı. Velinin sayfasında görünür, istersen WhatsApp ile gider."],
  ["Okundu takipli duyuru", "Geziyi, toplantıyı, oyuncak gününü bir kez yaz. Hangi veli okudu gör, okumayana tek tıkla gönder."],
  ["Aidat takibi", "Ayın aidatlarını tek düğmeyle oluştur. Kardeş indirimi çocuğa özel ücretle girilir, gecikenler listelenir."],
  ["Alerji herkesin önünde değil", "Alerji ve ilaç bilgisi veli rızasıyla tutulur; yalnızca müdür ve çocuğun öğretmeni görür, yoklama listesinde uyarır."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Çocuklar oyunda, kayıtlar yerinde</h1>
            <p>Kreş, anaokulu ve gündüz bakımevleri için çocuk ve veli kartı, yoklama, gün raporu, aidat ve duyuru. Öğretmen bir dakikada işaretler, veli kendi sayfasından görür.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Papatyalar · Bugün</b>
            <div className="r"><span>Defne A. · 08:42</span><span style={{ color: "#1d7a46" }}>Geldi</span></div>
            <div className="r"><span>Kerem Y. · 08:55</span><span style={{ color: "#1d7a46" }}>Geldi</span></div>
            <div className="r"><span>Ada S.</span><span style={{ color: "#b4232c" }}>Gelmedi · veliye sor</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Defne&apos;nin günü</b>
            <div className="r"><span>Yemek</span><span>Hepsini yedi</span></div>
            <div className="r"><span>Uyku</span><span>70 dk</span></div>
            <div className="r"><span>Teslim · 17:20</span><span>Babası aldı</span></div>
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
          © {new Date().getFullYear()} KreşPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
