import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. UstaPlan özel nitelikli (sağlık vb.) veri işlemez.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (firma sahibinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Firmaların müşteri verileri)",
    body: [
      "Firma (hesap sahibi), müşterilerinin ve ekiplerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (UstaPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "UstaPlan'da müşterinin adı, telefonu, firma adı, e-postası, adres kartı (açık adres, ilçe, kapı kodu ya da anahtar notu), cihaz bilgisi ve seri numarası, teklif ve onay kaydı, iş, garanti, ödeme ve değerlendirme kayıtları; ekip üyelerinin adları ve ekip telefonu tutulur.",
      "Not alanlarına sağlık, inanç gibi özel nitelikli veri yazılmamalıdır. Ekibin izin kaydında nedenin sağlıkla ilgili olduğu belirtilmez, yalnızca \"izinli\" yazılır.",
      "Kapı kodu ve müşteri telefonu, ekibin bağlantısında yalnızca iş günü ve iş bitene kadar görünür. Firma, işten ayrılan çalışanın bildiği ekip bağlantısını yenilemekle ve anahtar / kod bilgisini gerekmediğinde silmekle yükümlüdür.",
      "Firma müşterilerini ve çalışanlarını aydınlatmak, gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki izin kutusu, müşterinin aydınlatıldığını ve WhatsApp ile yazılmasını kabul ettiğini kayıt altına almak içindir.",
      "UstaPlan verileri yalnızca firmanın talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, firmalar arası satır düzeyinde veri ayrımı, müşteri verisini dışa aktarma ve kalıcı silme (yalnızca firma sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler firmaya bildirilir.",
      "Veri ihlali halinde firma gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; firma öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni (Servis, tesisat ve tadilat)",
    body: [
      "Hizmet aldığınız firma, kişisel verilerinizin veri sorumlusudur. Ad, telefon, adres, varsa kapı kodu veya anahtar bilgisi, cihazlarınız ve seri numaraları, size verilen teklifler ile onayınız, iş, garanti ve ödeme kayıtlarınız ile verdiğiniz puan; teklif hazırlanması, işin planlanması, ekibin adrese ulaşması, garantinin ve hesabın takibi ve sizinle iletişim kurulması amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası), m.5/2-ç (hukuki yükümlülük). Telefon ve WhatsApp ile bilgilendirme, onayınıza dayanılarak yapılır.",
      "Adresinizi ve adınızı firma ile işe gelecek ekip görür. Teklif sayfasında adınız ve ilçeniz yazar; bağlantıyı başkasıyla paylaşırsanız onlar da görür. Kapı kodu ve telefonunuz ekibe yalnızca iş günü, iş bitene kadar gösterilir.",
      "Verileriniz UstaPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır; yasal zorunluluk dışında kimseyle paylaşılmaz.",
      "Lütfen not alanına sağlık bilgisi gibi özel nitelikli veri yazmayın.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan hizmet aldığınız firmaya başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: UstaPlan teklif, iş emri ve saha ekibi planlama yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← UstaPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
