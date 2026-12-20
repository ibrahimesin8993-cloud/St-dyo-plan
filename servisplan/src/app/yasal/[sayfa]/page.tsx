import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup
// bir KVKK avukatına kontrol ettirin.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (işletmenin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (İşletmelerin müşteri verileri)",
    body: [
      "İşletme (hesap sahibi), müşterilerinin ve araçlarının kişisel verileri (ad, telefon, plaka, şasi numarası, servis geçmişi) bakımından veri sorumlusudur. [Şirket unvanı] (ServisPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "İşletme; müşterilerini aydınlatmak, hatırlatma mesajları için iletişim izni almak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki aydınlatma kutusu bunun yapıldığını kayıt altına almak içindir.",
      "ServisPlan verileri yalnızca işletmenin talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, işletmeler arası satır düzeyinde veri ayrımı, müşteriye gönderilen iş emri bağlantılarının tahmin edilemez anahtarla korunması ve bu sayfalarda müşteri adı / telefonunun gösterilmemesi, müşteri verisini dışa aktarma ve kalıcı silme.",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler işletmeye bildirilir.",
      "Veri ihlali halinde işletme gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; işletme öncesinde verilerini dışa aktarabilir. Fatura ve muhasebe kayıtlarının yasal saklama süreleri işletmenin sorumluluğundadır.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni ve İletişim İzni",
    body: [
      "Aracınızı getirdiğiniz ya da randevu talep ettiğiniz işletme, kişisel verilerinizin veri sorumlusudur.",
      "İşlenen veriler: ad soyad / unvan, telefon, e-posta, araç plakası, marka-model, şasi numarası, kilometre, yapılan işlemler, parça ve işçilik tutarları, ödemeler.",
      "Amaç: randevunuzun planlanması, aracınızın kabulü ve onarımı, teklif ve fatura hazırlanması, garanti ve servis geçmişinin tutulması, sizinle iletişim kurulması. Hukuki sebep: KVKK m.5/2-c (sözleşmenin kurulması ve ifası) ve m.5/2-ç (hukuki yükümlülük).",
      "Randevu ve bakım zamanı hatırlatmaları için telefon / WhatsApp üzerinden size ulaşılmasını kabul ediyorsunuz. Bu izni dilediğiniz zaman işletmeye bildirerek geri alabilirsiniz.",
      "Verileriniz ServisPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve işletme dışında kimseyle paylaşılmaz (yasal zorunluluklar hariç).",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan işletmeye başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: ServisPlan araç, iş emri ve randevu yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← ServisPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
