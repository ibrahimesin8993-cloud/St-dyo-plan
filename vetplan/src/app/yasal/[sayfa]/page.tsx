import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup bir KVKK avukatına kontrol ettirin.
// Hayvanlara ait sağlık bilgileri KVKK anlamında kişisel veri değildir; ancak hayvan sahibinin ad, telefon,
// adres gibi bilgileri kişisel veridir. Bu nedenle sahip için aydınlatma ve iletişim izni alınır.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (klinik / hekim) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Kliniklerin hayvan sahibi verileri)",
    body: [
      "Klinik (hesap sahibi), hayvan sahiplerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (VetPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "Klinik; hayvan sahiplerini aydınlatmak, hatırlatma mesajları için iletişim izni almak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki onay kutusu bu iznin alındığını kayıt altına almak içindir.",
      "VetPlan verileri yalnızca kliniğin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, klinikler arası satır düzeyinde veri ayrımı, muayene notlarına yalnızca hekim rolünün erişimi, hayvan sahibi verisini dışa aktarma ve kalıcı silme.",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler kliniğe bildirilir.",
      "Veri ihlali halinde klinik gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; klinik öncesinde verilerini dışa aktarabilir.",
      "Yasal kayıtlar: Veteriner hekimlerin tutmakla yükümlü olduğu resmî kayıtlar (ör. aşı ve ilaç kayıtları, PetVet/Bakanlık bildirimleri) bu yazılımın yerine geçmez; ilgili resmî sistemlere ayrıca bildirim yapılmalıdır.",
    ],
  },
  sahip: {
    title: "Hayvan Sahibi Aydınlatma Metni ve İletişim İzni",
    body: [
      "Randevu aldığınız veteriner kliniği / pet kuaför, kişisel verilerinizin veri sorumlusudur. Ad, telefon, e-posta, adres ve randevu bilgileriniz; hayvanınıza hizmet verilmesi, randevunun planlanması ve ödeme kayıtlarının tutulması amacıyla KVKK m.5/2-c (sözleşmenin kurulması ve ifası) kapsamında işlenir.",
      "Hayvanınızın aşı, muayene ve tedavi kayıtları hayvanınıza ait bilgilerdir; bu kayıtlar sizin adınızla birlikte saklanır ve yalnızca hizmet amacıyla kullanılır.",
      "İletişim izni: Onay vermeniz halinde randevu ve aşı zamanı hatırlatmaları telefon, SMS veya WhatsApp üzerinden size iletilir. Bu izni dilediğiniz zaman geri alabilirsiniz.",
      "Verileriniz VetPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve klinik dışında kimseyle paylaşılmaz (yasal zorunluluklar hariç).",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan kliniğe başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: VetPlan veteriner kliniği ve pet kuaför yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← VetPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
