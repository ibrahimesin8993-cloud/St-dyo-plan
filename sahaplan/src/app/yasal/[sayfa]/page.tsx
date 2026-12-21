import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. SahaPlan özel nitelikli (sağlık vb.) veri işlemez.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (tesis işletmecisinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Tesislerin müşteri verileri)",
    body: [
      "Tesis işletmecisi (hesap sahibi), müşterilerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (SahaPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "SahaPlan'da müşteriler için yalnızca kimlik ve iletişim bilgisi (ad, telefon, takım adı, e-posta), rezervasyon ve ödeme kayıtları tutulur. Sağlık verisi gibi özel nitelikli kişisel veri girilmemelidir; not alanlarına bu tür bilgi yazılmamalıdır.",
      "Tesis işletmecisi müşterilerini aydınlatmak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki izin kutusu, müşterinin aydınlatıldığını ve WhatsApp ile hatırlatma almayı kabul ettiğini kayıt altına almak içindir.",
      "SahaPlan verileri yalnızca tesisin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, tesisler arası satır düzeyinde veri ayrımı, müşteri verisini dışa aktarma ve kalıcı silme (yalnızca işletme sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler tesise bildirilir.",
      "Veri ihlali halinde tesis gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; tesis öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni (Saha / kort rezervasyonu)",
    body: [
      "Rezervasyon yaptığınız tesis, kişisel verilerinizin veri sorumlusudur. Ad, telefon, takım adı ve rezervasyon / ödeme bilgileriniz rezervasyonunuzun planlanması, kapora ve ücret takibi ile sizinle iletişim kurulması amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası) ve m.5/2-f (meşru menfaat). Telefon ve WhatsApp ile hatırlatma mesajı, onayınıza dayanılarak gönderilir.",
      "Verileriniz SahaPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve tesis dışında kimseyle paylaşılmaz. Online rezervasyon sayfasında diğer kişiler adınızı göremez, yalnızca saatin dolu olduğunu görür.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan tesise başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: SahaPlan saha / kort rezervasyon yönetim yazılımına aylık veya yıllık abonelik.",
      "Ücret: seçilen planın fiyat sayfasında belirtilen bedeli, KDV hariçtir. Ödeme kredi kartı ile alınır ve her dönem başında yenilenir.",
      "Deneme: ilk 14 gün ücretsizdir; süre sonunda ödeme yapılmazsa hesap salt okunur olur.",
      "Abonelik iptali: istenildiği zaman yapılabilir; ödenmiş dönem sonuna kadar hizmet sürer.",
      "Uyuşmazlıklarda tüketici hakem heyetleri ve tüketici mahkemeleri yetkilidir.",
    ],
  },
  iade: {
    title: "İptal ve İade Koşulları",
    body: [
      "Abonelik her an iptal edilebilir; iptal, mevcut ödeme döneminin sonunda geçerli olur.",
      "Anında ifa edilen elektronik hizmetlerde cayma hakkı, Mesafeli Sözleşmeler Yönetmeliği m.15 uyarınca kullanılamayabilir; teknik bir sorun nedeniyle hizmet verilemezse ilgili dönemin ücreti iade edilir.",
      "İade talepleri için: [e-posta].",
    ],
  },
};

export default async function Yasal({ params }: { params: Promise<{ sayfa: string }> }) {
  const { sayfa } = await params;
  const p = pages[sayfa];
  if (!p) notFound();
  return (
    <div className="wrap" style={{ maxWidth: 760, padding: "40px 16px" }}>
      <Link href="/">← SahaPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
