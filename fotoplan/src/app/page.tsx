import Link from "next/link";
import ContactSheet from "./ContactSheet";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Kapora gelene kadar gün tutulur", "Çift arar, günü opsiyonlu yazarsın. Kapora süresinde gelirse çekim kesinleşir, gelmezse gün kendiliğinden boşalır ve sana haber verilir."],
  ["Aynı cumartesiye iki düğün yazılmaz", "Kim hangi çekimde, hangi salon dolu, takvimde görünür. Dolu kişiyi ikinci çekime yazamazsın; araya yol payı da konur."],
  ["Fotoğrafı müşteri telefondan seçer", "Galeri bağlantını ekle, müşteri beğendiği numaraları yazsın. Hakkını aşarsa ek ücreti görür, onaylayıp gönderir. Liste sana hazır gelir."],
  ["Hiçbir albüm unutulmaz", "Ayıklama, seçim, düzenleme, baskı, teslim. Her iş panoda bir sütunda durur, teslim tarihi geçen kırmızıya döner."],
  ["Sözleşme mesajla onaylanır", "Paket, tutar ve şartlar müşterinin sayfasında. Adını yazıp onaylar; kimin, ne zaman, hangi tutarı kabul ettiği kayıtlı kalır."],
  ["Paylaşım izni belli olur", "Müşteri fotoğraflarının Instagram'da paylaşılmasına ayrıca izin verir ya da vermez. İzin yoksa hem sen hem ekibin görür."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Günü kesinleştir, çek, zamanında teslim et</h1>
            <p>Düğün fotoğrafçıları ve fotoğraf stüdyoları için çekim takvimi, paket ve kapora, fotoğraf seçimi ve teslim takibi. “Albümümüz ne zaman çıkar?” mesajının cevabı müşterinin sayfasında hazır durur.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <ContactSheet />
        </div>
      </section>
      <div className="wrap">
        <div className="feat">{features.map(([t, d]) => <div key={t}><h3>{t}</h3><p className="muted">{d}</p></div>)}</div>
        <h2 style={{ fontSize: 30, marginBottom: 16 }} id="fiyat">Fiyatlar</h2>
        <div className="price">
          {PLANS.map((p) => (
            <div key={p.id} className={p.id === "pro" ? "hl" : ""}>
              <h3>{p.name}</h3><b>{p.price}<span className="muted"> /ay</span></b><p className="muted">{p.text}</p>
              <Link className={p.id === "pro" ? "btn" : "btn ghost"} href="/giris?mod=kayit">Ücretsiz başla</Link>
            </div>
          ))}
        </div>
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz. Çekim başına komisyon alınmaz. Fotoğraf dosyaların kendi Drive ya da galeri hesabında kalır.</p>
      </div>
      <footer>
        <div className="wrap">© {new Date().getFullYear()} FotoPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
