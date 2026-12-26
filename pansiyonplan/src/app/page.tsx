import Link from "next/link";
import Logo from "./Logo";
import { PLANS } from "@/lib/plans";

const features = [
  ["Aynı oda iki kez satılmaz", "Her oda bir satır, günler yan yana. Telefonla, Booking'den ya da kendi sayfandan gelen rezervasyonu tek takvime yaz; dolu odaya ikinci kayıt girilemez."],
  ["Kendi sayfandan, komisyonsuz", "Bağlantını Instagram'a ve Google'a koy. Misafir tarihini yazar, boş odaları toplam fiyatıyla görür, odayı ayırtır. Rezervasyon başına kesinti yok."],
  ["Kapora gelmezse oda açılır", "Toplamın yüzde kaçını isteyeceğini ve odayı kaç saat tutacağını sen belirle. Havale gelmezse oda kendiliğinden yeniden satışa çıkar."],
  ["KBS listesi hazır", "Misafir kimlik bilgisini gelmeden telefonundan yazar, hatalı T.C. numarası kabul edilmez. Kimin girişini, kimin çıkışını bildirmedin, tek listede görürsün. Bildirimi KBS ekranından sen yaparsın."],
  ["Hafta sonu, sezon, bayram", "Cuma cumartesiye ayrı fiyat, yaza yüzde 40 fark, bayrama en az üç gece. Tutar gece gece hesaplanır, defterde çarpma yapmazsın."],
  ["Çıkıştan temizliğe", "Misafir çıkınca oda temizlik listesine düşer. Kapora, minibar ve transfer hesapta toplanır; kalanı tahsil et ya da borcuna yaz."],
];

const Bar = ({ l, w, c = "onayli", children }: { l: number; w: number; c?: string; children: React.ReactNode }) => <span className={`bar-r ${c}`} style={{ left: `${l}%`, width: `${w}%` }}>{children}</span>;

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <Logo />
            <h1 style={{ marginTop: 28 }}>Hangi oda ne zaman boş, artık deftere bakma</h1>
            <p>Pansiyon, butik otel ve bungalovlar için oda takvimi, komisyonsuz online rezervasyon, kapora ve KBS takibi. Resepsiyonun yoksa da telefonundan yönetirsin.</p>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
              <Link className="btn" href="/giris?mod=kayit">14 gün ücretsiz dene</Link>
              <Link className="btn ghost" href="/giris">Giriş yap</Link>
            </div>
            <p style={{ fontSize: 14, marginTop: 12 }}>Kredi kartı gerekmez.</p>
          </div>
          <div className="mock" aria-label="Oda takvimi önizlemesi">
            <b>Temmuz</b>
            <div className="plan"><div className="in">
              <div className="ln"><div className="nm" /><div className="hd">{["Çar 14", "Per 15", "Cum 16", "Cmt 17", "Paz 18", "Pzt 19"].map((h) => <div key={h}>{h}</div>)}</div></div>
              <div className="ln"><div className="nm">101</div><div className="tr"><Bar l={0} w={41} c="iceride">Elif · 2 kişi</Bar><Bar l={42} w={33}>Okan · 2 gece</Bar></div></div>
              <div className="ln"><div className="nm">102</div><div className="tr"><Bar l={25} w={49} c="talep">Kapora bekleniyor</Bar></div></div>
              <div className="ln"><div className="nm">201</div><div className="tr"><Bar l={8} w={66}>Demir ailesi · 4 gece</Bar></div></div>
              <div className="ln"><div className="nm">Bahçe</div><div className="tr"><Bar l={0} w={25} c="iceride">Anna</Bar><Bar l={42} w={50}>Selin · 3 gece</Bar></div></div>
            </div></div>
            <p style={{ fontSize: 12, color: "#4d6470", margin: "10px 0 0" }}>Örnek görünüm. Biri çıkarken öbürü aynı gün girebilir.</p>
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
        <p className="muted">Fiyatlara KDV dahil değildir. Yıllık ödemede 2 ay ücretsiz. Rezervasyon başına komisyon alınmaz.</p>
      </div>
      <footer>
        <div className="wrap">© {new Date().getFullYear()} PansiyonPlan · <Link href="/yasal/kvkk">KVKK Aydınlatma Metni</Link> · <Link href="/yasal/sozlesme">Mesafeli Satış Sözleşmesi</Link> · <Link href="/yasal/iade">İptal ve İade</Link></div>
      </footer>
    </>
  );
}
