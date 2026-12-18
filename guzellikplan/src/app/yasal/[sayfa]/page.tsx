import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Cilt / sağlık bilgisi (özel nitelikli kişisel veri) işlenebildiği için
// yayına almadan önce şirket bilgilerinizle doldurup mutlaka bir KVKK avukatına kontrol ettirin.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (merkez yetkilisinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Merkezlerin müşteri verileri)",
    body: [
      "Merkez (hesap sahibi), müşterilerinin kişisel verileri ile cilt ve sağlık bilgileri bakımından veri sorumlusudur. [Şirket unvanı] (GüzellikPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "Merkez; müşterilerini aydınlatmak, cilt ve sağlık bilgileri için KVKK m.6 uyarınca açık rıza almak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki açık rıza kutusu bu rızanın alındığını kayıt altına almak içindir. Fotoğraf çekilecekse ayrıca yazılı rıza alınmalıdır; uygulama fotoğraf saklamaz.",
      "GüzellikPlan verileri yalnızca merkezin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, merkezler arası satır düzeyinde veri ayrımı, cilt profili ve uygulama notlarına yalnızca uzman rolünün erişimi (resepsiyon göremez), müşteri verisini dışa aktarma ve kalıcı silme.",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler merkeze bildirilir.",
      "Veri ihlali halinde merkez gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; merkez öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma ve Açık Rıza Metni",
    body: [
      "Randevu talep ettiğiniz güzellik merkezi, kişisel verilerinizin veri sorumlusudur. Ad, telefon, e-posta ve randevu bilgileriniz randevunuzun planlanması ve sizinle iletişim kurulması amacıyla işlenir.",
      "Uygulamalar sırasında tutulacak cilt ve sağlık bilgileri (cilt tipi, alerji ve ilaç bilgisi, uygulama öncesi / sonrası notları, cihaz ayarları) KVKK m.6 uyarınca özel nitelikli kişisel veridir; açık rızanıza dayanarak, yalnızca size güvenli uygulama yapılması için işlenir ve yalnızca uygulamayı yapan uzman tarafından görülür.",
      "Verileriniz GüzellikPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve merkez dışında kimseyle paylaşılmaz.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan merkeze başvurabilirsiniz. Açık rızanızı dilediğiniz zaman geri alabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: GüzellikPlan randevu, paket ve müşteri yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← GüzellikPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
