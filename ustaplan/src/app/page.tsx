import Link from "next/link";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Teklif telefondan onaylanır", "Kalemleri yaz, bağlantıyı WhatsApp'tan gönder. Müşteri teklifi telefonunda açar, adını yazıp onaylar. Kim, ne zaman, hangi tutara evet dedi, kayıtlı kalır."],
  ["Onaylanan teklif iş emri olur", "Gün ve ekip seç, yeter. Kalemler, kapora ve garanti süresi iş emrine kendiliğinden geçer. Üç gün süren banyo da takvimde üç gün yer tutar."],
  ["Aynı usta iki yerde olamaz", "Ekipler alt alta, günler yan yana. Arada yol payı bırakılır, dolu ekibe ikinci iş yazılamaz."],
  ["Usta telefonundan çalışır", "Uygulama kurmak, şifre ezberlemek yok. Adresi, arızayı ve yanına alacağı malzemeyi görür. Kullandığını ve aldığı parayı yazar, işi bitirir."],
  ["Malzeme bitmeden haberin olur", "Planlı işler malzemeyi ayırır, biten iş stoktan düşer. Alınacaklar listesi hazır gelir. Her işten sana ne kaldığını da görürsün."],
  ["Garanti ve bakım unutulmaz", "İş bitince müşterinin sayfasında garanti belgesi oluşur. Seri numarası, bitiş tarihi orada. Klima ve kombinin bakım zamanı gelince sana hatırlatılır."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Teklifi gönder, onayı al, ustayı yola çıkar</h1>
            <p>Tesisat, klima, elektrik ve tadilat firmaları için teklif, iş emri, saha takvimi, malzeme ve garanti takibi. Defterde kalan fiyat, unutulan garanti, “hangi ustadaydı bu iş” derdi biter.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock paper" aria-label="Onaylanmış teklif önizlemesi" style={{ maxWidth: 440, width: "100%", justifySelf: "center" }}>
            <div className="r" style={{ paddingTop: 0 }}><b>Teklif no 48</b><span>Akın Teknik</span></div>
            <h3 style={{ fontSize: 21, margin: "14px 0 6px" }}>Salon ve yatak odası klima montajı</h3>
            <div className="r"><span>Montaj işçiliği, 2 adet</span><span>7.000 ₺</span></div>
            <div className="r"><span>Bakır boru, 9 metre</span><span>4.680 ₺</span></div>
            <div className="r"><span>Dış ünite ayağı, 2 takım</span><span>1.000 ₺</span></div>
            <div className="r tot"><span>Toplam</span><span>12.680 ₺</span></div>
            <p style={{ fontSize: 13, color: "#64574f", margin: "46px 0 0" }}>İşçilik garantisi 1 yıl. Örnek görünüm.</p>
            <div className="stamp">ONAYLANDI<small>Selin U., telefonundan</small></div>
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
        <div className="wrap">© {new Date().getFullYear()} UstaPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
