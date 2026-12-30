import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. BüroPlan evrak dosyası saklamaz; ceza dosyaları yalnızca yetkili rollere açıktır.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (büro sahibinin) ve büro kullanıcılarının ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Büroların müvekkil verileri)",
    body: [
      "Büro (hesap sahibi), müvekkillerinin, karşı tarafların ve çalışanlarının kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (BüroPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "BüroPlan'da müvekkilin adı ya da unvanı, yetkilisi, telefonu, e-postası, vergi / T.C. kimlik numarası, verdiği beyannameler ve tutarları, evrak listesi, dosya, duruşma ve süre bilgileri, karşı tarafın adı, görüşme, ücret ve ödeme kayıtları; büro kullanıcılarının adı ve yetkisi tutulur.",
      "Evrak, dilekçe, defter ve beyanname dosyaları BüroPlan'da saklanmaz; yalnızca gelip gelmediği işaretlenir. GİB, SGK, UYAP ve e-Devlet şifreleri istenmez, hiçbir alana yazılmamalıdır.",
      "Ceza mahkûmiyeti ve güvenlik tedbirleriyle ilgili veriler KVKK m.6 uyarınca özel niteliklidir. Ceza dosyaları uygulamada her zaman gizlidir; bu dosyaları ve bütün dosya notlarını yalnızca büro sahibi ile avukat / mali müşavir yetkisindeki kullanıcı görür. Yetkilerin doğru verilmesi büronun sorumluluğudur.",
      "Avukatlık Kanunu m.36 ve 3568 sayılı Kanun m.43 kapsamındaki sır saklama yükümlülüğü büroya aittir. BüroPlan çalışanları destek için büronun açık talimatı olmadan müvekkil verisine bakmaz.",
      "Büro müvekkillerini aydınlatmak, gerekiyorsa VERBİS kaydını yapmak ve mesleki mevzuattaki saklama sürelerine uymakla yükümlüdür. Çalışan ayrıldığında erişimini kapatmak büronun sorumluluğudur.",
      "BüroPlan verileri yalnızca büronun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, bürolar arası satır düzeyinde veri ayrımı, yetkiye göre gizli dosya, müvekkil verisini dışa aktarma ve kalıcı silme (yalnızca büro sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler büroya bildirilir.",
      "Veri ihlali halinde büro gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; büro öncesinde verilerini dışa aktarabilir.",
    ],
  },
  muvekkil: {
    title: "Müvekkil Aydınlatma Metni (Mali müşavirlik ve avukatlık bürosu)",
    body: [
      "Hizmet aldığınız büro, kişisel verilerinizin veri sorumlusudur. Adınız, telefonunuz, e-postanız, vergi ya da T.C. kimlik numaranız, beyanname ve tahakkuk bilgileriniz, evrak listeniz, dosya ve duruşma bilgileriniz, görüşme, ücret ve ödeme kayıtlarınız; sözleşmeli hizmetin yürütülmesi, yasal sürelerin takibi, hesabın tutulması ve sizinle iletişim kurulması amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası), m.5/2-ç (hukuki yükümlülük), m.5/2-e (bir hakkın tesisi, kullanılması veya korunması). Ceza dosyalarındaki veriler m.6/3 kapsamında, bir hakkın tesisi, kullanılması veya korunması için zorunlu olduğu ölçüde işlenir. Telefon ve WhatsApp ile bilgilendirme onayınıza dayanılarak yapılır.",
      "Verileriniz, hizmetin gereği olarak Gelir İdaresi Başkanlığı, SGK, mahkemeler, icra daireleri ve arabulucular gibi yetkili kurumlara büro tarafından iletilebilir.",
      "Görüşme talebi formunda yalnızca konu başlığı, ad ve telefon istenir. Talebiniz müvekkillik ilişkisi kurmaz.",
      "Size özel sayfanın bağlantısını bilen herkes o sayfayı açabilir; bağlantıyı paylaşmayın, başkasının eline geçtiyse büroya haber verin, yenisi oluşturulur. Vergi numaranız ve dosyanızın konusu bu sayfada görünmez.",
      "Bu kayıtlar BüroPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır. Büro, meslek sırrı yükümlülüğü altındadır.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan hizmet aldığınız büroya başvurabilirsiniz. Vergi ve meslek mevzuatındaki saklama süreleri dolmadan bazı kayıtlar silinemeyebilir.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: BüroPlan beyanname, duruşma ve ücret takip yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← BüroPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
