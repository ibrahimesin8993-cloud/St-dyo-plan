import Link from "next/link";
import { PLANS } from "@/lib/plans";
import Logo from "./Logo";

const features = [
  ["Kursiyer dosyası", "Eksik evrak, kalan ders, sınav hakkı ve borç tek kartta. Kimin neyi eksik, panelde her sabah hazır."],
  ["Direksiyon dersi takvimi", "Her usta öğretici ayrı sütunda. Aynı araca, öğreticiye ya da kursiyere çakışan ders yazılamaz; günde 2 ders sınırı kendiliğinden korunur."],
  ["Toplu ders planı", "Gün ve saati seç, 14 dersin tamamı takvime tek seferde yerleşsin. Dolu günler atlanır ve sana söylenir."],
  ["Sınav takibi", "Teorik ve direksiyon sınavına kursiyerleri toplu yaz, sonucu işaretle. Kaçıncı hakta olduğunu uygulama sayar."],
  ["Peşinat ve taksit", "Peşinatı ve taksit sayısını gir, vadeler oluşsun. Gecikenler listesinden tek tıkla WhatsApp hatırlatması gönder."],
  ["Kursiyere özel sayfa", "Kursiyer dersini, sınavını, eksik evrakını ve taksitini kendi bağlantısından görür. \"Dersim ne zaman?\" telefonları azalır."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Kayıttan ehliyete, her kursiyer kontrol altında</h1>
            <p>Sürücü kursları için kursiyer dosyası, direksiyon dersi takvimi, sınav tarihleri ve taksit takibi. Büro, usta öğretici ve kursiyer aynı bilgiyi görür.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Uygulama önizlemesi">
            <b>Bugün · Direksiyon dersleri</b>
            <div className="r"><span>09:00 Elif K. · 16 ABC 123</span><span style={{ color: "#1d7a46" }}>Yapıldı</span></div>
            <div className="r"><span>10:00 Elif K. · 16 ABC 123</span><span style={{ color: "#1d7a46" }}>Yapıldı</span></div>
            <div className="r"><span>13:00 Burak T. · 16 DEF 456</span><span style={{ color: "#1f56c4" }}>Planlı</span></div>
            <b style={{ display: "block", marginTop: 14 }}>Elif K. · B sınıfı</b>
            <div className="r"><span>Teorik sınav</span><span style={{ color: "#1d7a46" }}>Geçti</span></div>
            <div className="r"><span>Direksiyon dersi</span><span>12 / 14</span></div>
            <div className="r"><span>3. taksit · 4.500 ₺</span><span style={{ color: "#b45309" }}>5 gün kaldı</span></div>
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
          © {new Date().getFullYear()} SürücüPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link>
        </div>
      </footer>
    </>
  );
}
