import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. PansiyonPlan özel nitelikli (sağlık vb.) veri işlemez; kimlik belgesi görüntüsü saklamaz.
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
    title: "Veri İşleme Sözleşmesi (Tesislerin misafir verileri)",
    body: [
      "İşletme (hesap sahibi), misafirlerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (PansiyonPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "PansiyonPlan'da rezervasyonu yapan için kimlik ve iletişim bilgisi (ad, telefon, firma, e-posta), rezervasyon ve ödeme kayıtları; konaklayan her kişi için ad, uyruk, T.C. kimlik / pasaport numarası ve doğum tarihi tutulur. Bu bilgiler 1774 sayılı Kimlik Bildirme Kanunu gereği işletmenin yapacağı bildirim içindir.",
      "Kimlik belgesinin fotokopisi, fotoğrafı ya da taranmış hâli uygulamaya yüklenemez ve not alanlarına sağlık bilgisi gibi özel nitelikli veri yazılmamalıdır (Kişisel Verileri Koruma Kurulu'nun 06.11.2025 tarihli 2025/2120 sayılı ilke kararı). İşletme belgeyi yalnızca görerek doğrular.",
      "PansiyonPlan, KBS'ye bağlanmaz ve bildirim göndermez; bildirimi süresinde yapmak işletmenin yükümlülüğüdür. Kimlik ve pasaport numaraları, işletmenin belirlediği süre dolunca sonraki çıkış işleminde kendiliğinden silinir.",
      "İşletme misafirlerini aydınlatmak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki izin kutusu, misafirin aydınlatıldığını ve WhatsApp ile yazılmasını kabul ettiğini kayıt altına almak içindir.",
      "PansiyonPlan verileri yalnızca işletmenin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, işletmeler arası satır düzeyinde veri ayrımı, misafir verisini dışa aktarma ve kalıcı silme (yalnızca işletme sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler işletmeye bildirilir.",
      "Veri ihlali halinde işletme gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; işletme öncesinde verilerini dışa aktarabilir.",
    ],
  },
  misafir: {
    title: "Misafir Aydınlatma Metni (Konaklama)",
    body: [
      "Rezervasyon yaptığınız tesis, kişisel verilerinizin veri sorumlusudur. Ad, telefon, firma adı, rezervasyon ve ödeme bilgileriniz; odanızın hazırlanması, kapora ve hesap takibi ve sizinle iletişim kurulması amacıyla işlenir.",
      "Konaklayan herkesin adı, uyruğu, T.C. kimlik ya da pasaport numarası, doğum tarihi ile giriş ve çıkış zamanı, 1774 sayılı Kimlik Bildirme Kanunu gereği kolluk birimlerine (KBS üzerinden Emniyet ya da Jandarma) bildirilmek üzere işlenir. Kimliğinizin fotokopisi ya da fotoğrafı istenmez; tesis belgenizi yalnızca görerek doğrular.",
      "Hukuki sebep: KVKK m.5/2-a ve ç (kanunda öngörülme, hukuki yükümlülük), m.5/2-c (sözleşmenin kurulması ve ifası). Telefon ve WhatsApp ile bilgilendirme, onayınıza dayanılarak yapılır.",
      "Verileriniz PansiyonPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır; yasal bildirim dışında kimseyle paylaşılmaz. Kimlik ve pasaport numaranız, tesisin belirlediği süre dolunca bu yazılımdan silinir. Online rezervasyon sayfasında diğer kişiler adınızı ya da odanızı göremez.",
      "Birlikte konaklayacağınız kişilerin bilgisini yazıyorsanız onları bu metinden haberdar etmeniz gerekir. Lütfen not alanına sağlık bilgisi yazmayın.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan tesise başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: PansiyonPlan oda rezervasyonu yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← PansiyonPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
