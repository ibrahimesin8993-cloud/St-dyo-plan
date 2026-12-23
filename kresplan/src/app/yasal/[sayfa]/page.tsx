import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. Çocuk verisi ve sağlık verisi (alerji) işlendiği için bu kontrol özellikle önemlidir.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (okul yetkilisinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Okulların çocuk ve veli verileri)",
    body: [
      "Okul (hesap sahibi), çocukların ve velilerin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (KreşPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "KreşPlan'da tutulan veriler: çocuğun adı, doğum tarihi, sınıfı; velilerin ve çocuğu teslim alabilecek kişilerin adı, yakınlığı ve iletişim bilgisi; yoklama, geliş ve çıkış saati, yemek ve uyku bilgisi, gün notu; aidat ve ödeme kayıtları. T.C. kimlik numarası ve fotoğraf istenmez.",
      "Alerji, düzenli ilaç ve acil durum bilgisi özel nitelikli kişisel veridir (KVKK m.6). Bu bilgi yalnızca velinin ayrı açık rızası alındığında girilir, ayrı tabloda tutulur ve yalnızca kurucu/müdür ile çocuğun öğretmeni tarafından görülür. Rıza geri alınırsa kayıt tamamen silinir. Not alanlarına sağlık bilgisi yazılmamalıdır.",
      "Okul, velileri ve teslim alabilecek kişileri aydınlatmak, açık rızaları yazılı almak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Kütük defteri, ilaç defteri, çocuk dosyası ve resmi bildirimler okula aittir; KreşPlan bunların yerine geçmez.",
      "KreşPlan verileri yalnızca okulun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, okullar arası satır düzeyinde veri ayrımı, role ve sınıfa göre erişim, veriyi dışa aktarma ve kalıcı silme (yalnızca okul sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler okula bildirilir.",
      "Veri ihlali halinde okul gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; okul öncesinde verilerini dışa aktarabilir.",
    ],
  },
  veli: {
    title: "Veli Aydınlatma Metni",
    body: [
      "Çocuğunuzu kaydettirdiğiniz kreş veya anaokulu, sizin ve çocuğunuzun kişisel verilerinin veri sorumlusudur.",
      "Çocuğunuzun adı, doğum tarihi, sınıfı, yoklama, yemek, uyku ve gün notu bilgileri ile sizin adınız, yakınlığınız, telefonunuz, e-postanız ve ödeme kayıtlarınız; kaydın yapılması, çocuğun bakımı ve güvenle teslimi, ücret takibi ve sizinle iletişim amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası), m.5/2-ç (okulun hukuki yükümlülükleri) ve m.5/2-f (çocuğun güvenle teslimi için meşru menfaat). Telefon ve WhatsApp ile bilgilendirme onayınıza dayanılarak yapılır.",
      "Alerji ve düzenli ilaç gibi sağlık bilgileri özel nitelikli veridir. Yalnızca ayrı açık rızanızla kaydedilir, yalnızca kurucu/müdür ve çocuğunuzun öğretmeni görür. Rızanızı istediğiniz zaman geri alabilirsiniz; kayıt silinir. Online ön kayıt formunda sağlık bilgisi istenmez.",
      "Çocuğunuzun fotoğraf veya videosunun paylaşılması için okul sizden ayrıca izin ister; izin vermemeniz kaydınızı etkilemez.",
      "Çocuğu teslim alması için bildirdiğiniz kişileri, bilgilerinin okulla paylaşıldığı konusunda bilgilendiriniz.",
      "Verileriniz KreşPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır.",
      "Size gönderilen kişisel sayfa bağlantısını başkalarıyla paylaşmayın; bağlantıya sahip olan kişi çocuğunuzun yoklama, gün raporu ve ödeme bilgilerini görebilir. Okuldan bağlantının yenilenmesini isteyebilirsiniz.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan okula başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: KreşPlan okul yönetim yazılımına aylık veya yıllık abonelik.",
      "Ücret: seçilen planın fiyat sayfasında belirtilen bedeli, KDV hariçtir. Ödeme kredi kartı ile alınır ve her dönem başında yenilenir.",
      "Deneme: ilk 14 gün ücretsizdir; süre sonunda ödeme yapılmazsa hesap salt okunur olur.",
      "Abonelik iptali: istenildiği zaman yapılabilir; ödenmiş dönem sonuna kadar hizmet sürer.",
      "Uygulamadaki kontenjan bilgileri ve kayıtlar kolaylık içindir; mevzuata uygunluktan okul sorumludur.",
      "Uyuşmazlıklarda yetkili merci: [doldurulacak].",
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
  const p = Object.hasOwn(pages, sayfa) ? pages[sayfa] : undefined;
  if (!p) notFound();
  return (
    <div className="wrap" style={{ maxWidth: 760, padding: "40px 16px" }}>
      <Link href="/">← KreşPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
