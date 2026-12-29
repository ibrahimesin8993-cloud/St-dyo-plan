import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin. FotoPlan fotoğraf dosyası saklamaz, özel nitelikli veri işlemez.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (stüdyo sahibinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Stüdyoların müşteri verileri)",
    body: [
      "Stüdyo (hesap sahibi), müşterilerinin ve ekibinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (FotoPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "FotoPlan'da müşterinin ve eşinin / nişanlısının adı, telefonu, e-postası, çekim günü, yeri ve notları, paket, sözleşme onayı, seçtiği fotoğrafların numaraları, teslim, ödeme, paylaşım izni ve değerlendirme kayıtları; ekip üyelerinin adı, görevi, telefonu, izinli günleri ve çekim ücretleri tutulur.",
      "Fotoğraf dosyaları FotoPlan'da saklanmaz. Stüdyo kendi galeri ya da bulut hesabının bağlantısını ekler; o hesaptaki dosyaların güvenliğinden, erişim süresinden ve silinmesinden stüdyo sorumludur.",
      "Not alanlarına sağlık, inanç gibi özel nitelikli veri yazılmamalıdır. Ekibin izin kaydında nedenin sağlıkla ilgili olduğu belirtilmez, yalnızca \"izinli\" yazılır.",
      "Fotoğrafların stüdyonun tanıtımında kullanılması çekim sözleşmesinden ayrı bir açık rızaya bağlıdır. Uygulama bu izni ayrıca sorar, zamanını kaydeder ve geri alınmasını sağlar. İzin geri alındığında yayındaki fotoğrafı kaldırmak stüdyonun yükümlülüğüdür.",
      "Stüdyo müşterilerini ve çalışanlarını aydınlatmak, gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Müşteri telefonu ekip üyesine yalnızca çekimden bir gün önce ve çekim günü görünür; işten ayrılanın bağlantısını yenilemek stüdyonun sorumluluğudur.",
      "FotoPlan verileri yalnızca stüdyonun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, stüdyolar arası satır düzeyinde veri ayrımı, müşteri verisini dışa aktarma ve kalıcı silme (yalnızca stüdyo sahibi).",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler stüdyoya bildirilir.",
      "Veri ihlali halinde stüdyo gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; stüdyo öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni (Fotoğraf çekimi)",
    body: [
      "Hizmet aldığınız stüdyo, kişisel verilerinizin veri sorumlusudur. Adınız, eşinizin ya da nişanlınızın adı, telefonunuz, çekim gününüz ve yeri, paketiniz, sözleşme onayınız, seçtiğiniz fotoğrafların numaraları, ödeme kayıtlarınız ve verdiğiniz puan; çekimin planlanması, yapılması, teslimi, hesabın takibi ve sizinle iletişim kurulması amacıyla işlenir.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası), m.5/2-ç (hukuki yükümlülük). Telefon ve WhatsApp ile bilgilendirme, onayınıza dayanılarak yapılır.",
      "Fotoğraflarınızın stüdyonun sitesinde, sosyal medyasında ya da vitrininde gösterilmesi ancak ayrıca açık rıza verirseniz mümkündür. Bu izni çekim sayfanızdan verebilir, dilediğiniz zaman geri alabilirsiniz. Vermemeniz aldığınız hizmeti etkilemez. Fotoğrafta çocuk varsa izni velisi verir.",
      "Adınızı, çekim yerini ve notunuzu stüdyo ile çekime gelecek ekip görür. Telefonunuz ekibe yalnızca çekimden bir gün önce ve çekim günü gösterilir.",
      "Çekim sayfanızın bağlantısını bilen herkes o sayfayı açabilir, bu yüzden bağlantıyı yalnızca güvendiğiniz kişilerle paylaşın. Fotoğraf dosyaları FotoPlan'da değil, stüdyonun kendi galeri hesabında durur.",
      "Bu kayıtlar FotoPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır; yasal zorunluluk dışında kimseyle paylaşılmaz.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan hizmet aldığınız stüdyoya başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: FotoPlan çekim, kapora ve teslim takip yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← FotoPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
