import Link from "next/link";
import { notFound } from "next/navigation";

// DİKKAT: Bu metinler şablondur. Yayına almadan önce şirket bilgilerinizle doldurup bir KVKK avukatına kontrol ettirin.
const pages: Record<string, { title: string; body: string[] }> = {
  kvkk: {
    title: "KVKK Aydınlatma Metni (Hesap sahipleri)",
    body: [
      "Veri sorumlusu: [Şirket unvanı], [adres], [e-posta].",
      "İşlenen veriler: hesap sahibinin (salon sahibinin) ad, e-posta, fatura ve kullanım bilgileri.",
      "Amaç: hizmetin sunulması, faturalandırma, yasal yükümlülüklerin yerine getirilmesi ve destek.",
      "Hukuki sebep: KVKK m.5/2-c (sözleşmenin ifası), m.5/2-ç (hukuki yükümlülük).",
      "Aktarım: barındırma ve veritabanı hizmet sağlayıcıları (Avrupa Birliği'ndeki sunucular; KVKK m.9 kapsamında standart sözleşme ile), ödeme kuruluşu, mali müşavir.",
      "Haklarınız: KVKK m.11 kapsamındaki başvurularınızı [e-posta] adresine iletebilirsiniz.",
    ],
  },
  isleyen: {
    title: "Veri İşleme Sözleşmesi (Salonların müşteri verileri)",
    body: [
      "Salon (hesap sahibi), müşterilerinin ve personelinin kişisel verileri bakımından veri sorumlusudur. [Şirket unvanı] (KuaförPlan) bu veriler için yalnızca veri işleyen konumundadır.",
      "Salon; müşterilerini aydınlatmak, ticari ileti (kampanya) göndermeden önce İYS kaydı ve onay almak ve gerekiyorsa VERBİS kaydını yapmakla yükümlüdür. Uygulamadaki onay kutusu bilgilendirmenin yapıldığını kayıt altına almak içindir.",
      "KuaförPlan sağlık verisi (alerji, hastalık vb.) işlemek için tasarlanmamıştır; salon müşteri notlarına bu tür bilgileri yazmamalıdır.",
      "KuaförPlan verileri yalnızca salonun talimatıyla ve hizmeti sunmak için işler; reklam veya başka amaçla kullanmaz, üçüncü kişilere satmaz.",
      "Teknik tedbirler: aktarım sırasında ve sunucuda şifreleme, salonlar arası satır düzeyinde veri ayrımı, prim ve ayarlara yalnızca salon sahibinin erişimi, müşteri verisini dışa aktarma ve kalıcı silme.",
      "Alt işleyenler: [Supabase Inc. (veritabanı, Frankfurt)], [Vercel Inc. (barındırma)]. Değişiklikler salona bildirilir.",
      "Veri ihlali halinde salon gecikmeksizin bilgilendirilir. Sözleşme sona erdiğinde veriler 30 gün içinde silinir; salon öncesinde verilerini dışa aktarabilir.",
    ],
  },
  musteri: {
    title: "Müşteri Aydınlatma Metni",
    body: [
      "Randevu aldığınız salon, kişisel verilerinizin veri sorumlusudur. Adınız, telefon numaranız ve randevu bilgileriniz randevunuzun planlanması, size hatırlatma gönderilmesi ve ödeme takibi amacıyla işlenir (KVKK m.5/2-c).",
      "Doğum gününüz ve hizmet tercihleriniz (ör. saç rengi formülü) yalnızca size verilen hizmeti kişiselleştirmek için, siz paylaşırsanız kaydedilir.",
      "Verileriniz KuaförPlan yazılımı üzerinden, Avrupa Birliği'ndeki sunucularda saklanır ve salon dışında kimseyle paylaşılmaz. Kampanya mesajları ancak ayrıca onay vermeniz halinde gönderilir.",
      "KVKK m.11 kapsamındaki haklarınız (bilgi alma, düzeltme, silme, itiraz) için doğrudan salona başvurabilirsiniz.",
    ],
  },
  sozlesme: {
    title: "Mesafeli Satış ve Kullanım Sözleşmesi",
    body: [
      "Satıcı: [Şirket unvanı], [adres], [vergi dairesi/no], [e-posta], [telefon].",
      "Hizmet: KuaförPlan salon randevu ve yönetim yazılımına aylık veya yıllık abonelik.",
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
      <Link href="/">← KuaförPlan</Link>
      <h1 style={{ margin: "16px 0" }}>{p.title}</h1>
      {p.body.map((t) => <p key={t}>{t}</p>)}
    </div>
  );
}
