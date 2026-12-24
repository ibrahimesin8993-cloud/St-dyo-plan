import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (ofis yetkilisinin) ad, e-posta, telefon, yetki belgesi numarası, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Emlak ofislerinin müşteri verileri)",
    body: [
      "Emlak ofisi (hesap sahibi), müşterilerinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (EmlakPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "EmlakPlan'da tutulan veriler: müşterinin adı, telefonu, e-postası, aradığı taşınmazın özellikleri ve bütçesi, yer gösterme randevuları ve görüşü; mal sahibinin taşınmaz bilgileri, adresi ve kabul edeceği en düşük fiyat; satış, kiralama ve hizmet bedeli kayıtları.",
      "T.C. kimlik numarası, tapu görüntüsü ve özel nitelikli kişisel veri istenmez. Gösterme belgesindeki kimlik numarası elle doldurulur, sisteme kaydedilmez. Not alanlarına bu tür bilgiler yazılmamalıdır.",
      "Ofis, müşterilerini aydınlatmak, iletişim izni almak, ticari elektronik iletilerde İYS kurallarına uymak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Yetkilendirme sözleşmesi, gösterme belgesi ve aracılık sözleşmelerinin düzenlenmesi ve saklanması ofise aittir.",
      "EmlakPlan verileri yalnızca ofisin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz, başka ofislerle paylaşmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, ofisler arası satır düzeyinde veri ayrımı, danışman bazında erişim, veriyi dışa aktarma ve kalıcı silme (yalnızca ofis sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler ofise bildirilir.",
      "Veri ihlali halinde ofis gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; ofis öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni",
    body: [
      "Başvurduğunuz emlak ofisi, kişisel verilerinizin veri sorumlusudur.",
      "Adınız, telefonunuz, e-postanız, aradığınız taşınmazın özellikleri ve bütçeniz, yer gösterme randevularınız ve görüşleriniz; size uygun taşınmaz bulunması, randevu düzenlenmesi ve sizinle iletişim amacıyla işlenir. Mal sahibiyseniz taşınmazınızın bilgileri, adresi, istediğiniz fiyat ve ilan yetkinizin süresi de işlenir.",
      "Bir satış veya kiralama gerçekleşirse işlem bedeli, hizmet bedeli ve ödeme kayıtlarınız tutulur.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası) ve m.5/2-ç (Taşınmaz Ticareti Hakkında Yönetmelik ve vergi mevzuatından doğan yükümlülükler). Telefon ve WhatsApp ile bilgilendirme onayınıza dayanılarak yapılır; onayınızı istediğiniz zaman geri alabilirsiniz.",
      "Mal sahibinin adı, açık adresi ve en düşük fiyatı ilan sayfasında gösterilmez. Taşınmazı gezen kişilerin adları mal sahibine bu uygulama üzerinden gösterilmez; yalnızca sayıları paylaşılır.",
      "Verileriniz EmlakPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır.",
      "Size gönderilen kişisel sayfa bağlantısını başkalarıyla paylaşmayın; bağlantıya sahip olan kişi size gönderilen taşınmazları ve randevularınızı görebilir. Ofisten bağlantının yenilenmesini isteyebilirsiniz.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan emlak ofisine başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: EmlakPlan emlak ofisi yönetim yazılımına aylık veya yıllık abonelik.",
      "Ücret: seçilen planın fiyat sayfasında belirtilen bedeli, KDV hariçtir. Ödeme kredi kartı ile alınır ve her dönem başında yenilenir.",
      "Deneme: ilk 14 gün ücretsizdir; süre sonunda ödeme yapılmazsa hesap salt okunur olur.",
      "Abonelik iptali: istenildiği zaman yapılabilir; ödenmiş dönem sonuna kadar hizmet sürer.",
      "Uygulamadaki hizmet bedeli sınırları, yetki uyarıları ve belge şablonları kolaylık içindir; mevzuata uygunluktan emlak ofisi sorumludur.",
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
      <Link href="/">← EmlakPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
