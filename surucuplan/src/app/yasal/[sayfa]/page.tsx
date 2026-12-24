import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. Sağlık raporu ve adli sicil belgesinin içeriği SürücüPlan'da tutulmaz.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (sürücü kursu yetkilisinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Kursların kursiyer verileri)",
    body: [
      "Sürücü kursu (hesap sahibi), kursiyerlerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (SürücüPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "SürücüPlan'da kursiyerler için kimlik ve iletişim bilgisi (ad, telefon, e-posta, doğum tarihi, 18 yaş altı için veli bilgisi), direksiyon dersi, sınav, taksit ve ödeme kayıtları tutulur. T.C. kimlik numarası istenmez.",
      "Sürücü olur raporu ve adli sicil belgesi özel nitelikli kişisel veri içerir. Bu belgeler SürücüPlan'a yüklenmez ve içerikleri girilmez; yalnızca belgenin teslim alındığı tarih kaydedilir ve bunu usta öğreticiler göremez. Not alanlarına sağlık veya sabıka bilgisi yazılmamalıdır.",
      "Kurs, kursiyerlerini (18 yaş altıysa velilerini) aydınlatmak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. MEBBİS ve resmi evrak saklama yükümlülükleri kursa aittir; SürücüPlan bu sistemlerin yerine geçmez.",
      "SürücüPlan verileri yalnızca kursun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, kurslar arası satır düzeyinde veri ayrımı, role göre erişim, kursiyer verisini dışa aktarma ve kalıcı silme (yalnızca kurs sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler kursa bildirilir.",
      "Veri ihlali halinde kurs gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; kurs öncesinde verilerini dışa aktarabilir.",
    ],
  },
  kursiyer: {
    title: "Kursiyer Aydınlatma Metni",
    body: [
      "Kaydolduğunuz sürücü kursu, kişisel verilerinizin veri sorumlusudur. Ad, telefon, e-posta, doğum tarihi, (18 yaş altıysanız) veli bilgisi, ders, sınav ve ödeme bilgileriniz kaydınızın yapılması, derslerin ve sınavların planlanması, ücret takibi ve sizinle iletişim kurulması amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası) ve m.5/2-ç (kursun hukuki yükümlülükleri). Telefon ve WhatsApp ile bilgilendirme, onayınıza dayanılarak gönderilir.",
      "Kursun yasal olarak istediği sağlık raporu ve adli sicil belgesinin içeriği bu yazılıma girilmez; yalnızca teslim edildiği kaydedilir. Bu belgelerin aslına ilişkin aydınlatmayı kurs ayrıca yapar.",
      "Verileriniz SürücüPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır. Kurs, mevzuat gereği Millî Eğitim Bakanlığı sistemlerine ayrıca bildirim yapar.",
      "Size gönderilen kişisel bilgi sayfası bağlantısını başkalarıyla paylaşmayın; bağlantıya sahip olan kişi ders, sınav, eksik evrak ve ödeme bilgilerinizi görebilir. Kurstan bağlantının yenilenmesini isteyebilirsiniz.",
      "18 yaşından küçük kursiyerler için aydınlatma ve onay, veli veya vasi tarafından verilir.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan kursa başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: SürücüPlan sürücü kursu yönetim yazılımına aylık veya yıllık abonelik.",
      "Ücret: seçilen planın fiyat sayfasında belirtilen bedeli, KDV hariçtir. Ödeme kredi kartı ile alınır ve her dönem başında yenilenir.",
      "Deneme: ilk 14 gün ücretsizdir; süre sonunda ödeme yapılmazsa hesap salt okunur olur.",
      "Abonelik iptali: istenildiği zaman yapılabilir; ödenmiş dönem sonuna kadar hizmet sürer.",
      "Uygulamadaki ders saati ve sınav hakkı uyarıları kolaylık içindir; mevzuata uygunluktan kurs sorumludur.",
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
      <Link href="/">← SürücüPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
