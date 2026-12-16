import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Çocuklara ait kişisel veriler işlendiği için
// yayına almadan önce şirket bilgilerinizle doldurup mutlaka bir KVKK avukatına kontrol ettirin.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (kurum yetkilisinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Kurumların öğrenci ve veli verileri)",
    body: [
      "Kurum (hesap sahibi), öğrencilerinin ve velilerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (KursPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "Kurum; veli ve öğrencileri aydınlatmak, gerekiyorsa açık rıza almak ve VERBİS yükümlülüğünü yerine getirmekle sorumludur. Uygulamadaki veli onayı kutusu bu bilgilendirmenin yapıldığını kayıt altına almak içindir.",
      "KursPlan sağlık bilgisi gibi özel nitelikli kişisel veri tutmak için tasarlanmamıştır. Kurum, idari not alanlarına bu tür bilgi yazmamalıdır.",
      "KursPlan verileri yalnızca kurumun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, kurumlar arası satır düzeyinde veri ayrımı, öğrenci verisini dışa aktarma ve kalıcı silme.",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler kuruma bildirilir.",
      "Veri ihlali halinde kurum gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; kurum öncesinde verilerini dışa aktarabilir.",
    ],
  },
  veli: {
    title: "Veli ve Öğrenci Aydınlatma Metni",
    body: [
      "Kayıt olduğunuz kurum, sizin ve çocuğunuzun kişisel verilerinin veri sorumlusudur. Öğrencinin adı, sınıfı, okulu, doğum tarihi ile velinin adı, telefonu ve e-postası; kayıt, ders programı, yoklama, ücret ve taksit takibi ile sizinle iletişim amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (eğitim hizmeti sözleşmesinin kurulması ve ifası) ve m.5/2-f (kurumun meşru menfaati). Devamsızlık, ödev ve ödeme hatırlatmalarının WhatsApp ile gönderilmesi için onayınız alınır.",
      "Sağlık bilgisi gibi özel nitelikli veriler bu sistemde tutulmaz.",
      "Verileriniz KursPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve kurum dışında kimseyle paylaşılmaz.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan kuruma başvurabilirsiniz. Onayınızı dilediğiniz zaman geri alabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: KursPlan öğrenci, yoklama ve taksit yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← KursPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
