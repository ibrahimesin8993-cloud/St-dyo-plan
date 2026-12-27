import Link from "next/link";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Aynı ekip iki yerde olamaz", "Ekipler alt alta, günler yan yana. İki iş arasına yol payı konur; dolu ekibe ikinci iş yazılamaz. Boş yere dokun, işi ekle."],
  ["Periyodik işi bir kez yaz", "Her salı temizlenen ev, iki haftada bir gidilen ofis, haftada üç gün silinen merdiven. Önümüzdeki sekiz hafta takvime kendiliğinden düşer."],
  ["Adres kartı", "Kaç oda, kapı kodu kaç, anahtar kimde, parkeye su değecek mi? Her adresin kartı var. Kapı kodunu ekip yalnızca iş günü görür."],
  ["Ekip telefonundan çalışır", "Uygulama kurmak, şifre ezberlemek yok. Ekip bağlantıyı açar, sıradaki adresi ve yol tarifini görür, yapılacakları işaretler, işi bitirir."],
  ["Kapıda alınan para kaybolmaz", "Ekip aldığı tutarı yazar, sen Ekip 1'in cebinde ne kadar nakit olduğunu görürsün. Akşam teslim alınca tek dokunuşla kapanır. Kimin borcu kaldı, listede."],
  ["Müşteri kendisi talep eder", "Bağlantını Instagram'a koy. Müşteri 3+1 mi, 120 metrekare mi seçer; fiyatı ve boş saatleri görür, adresini yazar. Sen onaylarsın. İş bitince puan verir."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Hangi ekip nerede, kim ödedi, hepsi önünde</h1>
            <p>Ev, ofis ve bina temizliği yapan firmalar için haftalık ekip planı, adres kartları, periyodik iş ve tahsilat takibi. Sabah “bugün nereye gidiyoruz” telefonları biter.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Ekip telefonunda günlük plan önizlemesi" style={{ maxWidth: 420, width: "100%", justifySelf: "center" }}>
            <b>Ekip 1, bugün 3 iş</b>
            <div className="r"><span>09:00 Moda, 2+1</span><span>Bitti, 3.000 ₺ alındı</span></div>
            <div className="now"><b>14:00 Göztepe, 3+1</b>Bağdat Cad. 112, daire 9<br />Kapı kodu 4471</div>
            <div className="ck"><i>✓</i>Mutfak tezgâhı ve ocak</div>
            <div className="ck"><i>✓</i>Banyo ve tuvalet</div>
            <div className="ck"><i /> Cam içleri</div>
            <div className="r" style={{ marginTop: 10 }}><span>18:30 Ofis, 140 m²</span><span>Her salı</span></div>
            <p style={{ fontSize: 12, color: "#4b6379", margin: "10px 0 0" }}>Örnek görünüm. Ekip bu sayfayı WhatsApp&apos;tan gelen bağlantıyla açar.</p>
          </div>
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
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz. İş başına komisyon alınmaz.</p>
      </div>
      <footer>
        <div className="wrap">© {new Date().getFullYear()} TemizlikPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
