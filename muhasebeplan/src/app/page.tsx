import Link from "next/link";
import CalendarLeaf from "./CalendarLeaf";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Beyannamenin son günü hazır gelir", "KDV, muhtasar, geçici vergi, yıllık beyanname, e-Defter beratı. Her müvekkil için kendiliğinden açılır; hafta sonuna ve bayrama denk gelen gün ilk iş gününe kayar."],
  ["Süreyi elle saymazsın", "Tebliğ tarihini ve süreyi yaz. E-tebligatın beş günü, adli tatil ve resmî tatiller hesaba katılır, nasıl bulunduğu yanında yazar."],
  ["Eksik evrakın peşinden koşmazsın", "Kimden ne istediğin her ay listelenir. Müvekkil kendi sayfasından gönderdiğini işaretler, kalanlar için hazır WhatsApp mesajı açılır."],
  ["Aylık ücret unutulmaz", "Ücret her ay KDV ve stopajıyla birlikte hesaba yazılır. Kim kaç aydır ödemiyor görünür, yıl başı zammını tek seferde yaparsın."],
  ["Gizli dosya gizli kalır", "Ceza dosyalarını ve gizli işaretlediklerini çalışanlar göremez. Dosya notlarını yalnızca avukat ve mali müşavir okur."],
  ["Karşı taraf müvekkilin çıkmaz", "Yeni dosya açarken karşı tarafın adı müvekkil listende aranır. Menfaat çatışması varsa baştan uyarılırsın."],
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Son günü kaçırmayan büro</h1>
            <p>Mali müşavirler ve avukatlar için müvekkil kartı, beyanname ve duruşma takvimi, evrak listesi ve aylık ücret takibi. Bugün ne yetişecek, kimden evrak gelmedi, kim ödemedi: hepsi tek sayfada.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <CalendarLeaf />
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
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz. GİB ve UYAP hesaplarının şifreleri istenmez; BüroPlan bu sistemlere bağlanmaz.</p>
      </div>
      <footer>
        <div className="wrap">© {new Date().getFullYear()} BüroPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
