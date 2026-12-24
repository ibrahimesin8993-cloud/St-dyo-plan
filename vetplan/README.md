# VetPlan

Veteriner klinikleri, muayenehaneler ve pet kuaförler için hasta (hayvan) takip, aşı hatırlatma ve randevu SaaS'ı. Her klinik kendi hesabıyla kaydolur; verisi diğer kliniklerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Hayvan sahibi + hayvan kartı**: bir sahibin birden çok hayvanı; tür, ırk, cinsiyet, yaş (aylık / yaş), kısırlaştırma, renk, **mikroçip**, alerji / huy uyarısı (randevuda kırmızı şerit olarak görünür). Sahip, telefon, hayvan adı veya çip numarasıyla arama. Hayvan öldü işaretlenince hatırlatmalar durur, kayıtlar saklanır.
- **Aşı karnesi ve aşı takvimi**: her aşının uygulama tarihi, sonraki doz, lot numarası. Hizmetlere "aşı tekrarı (gün)" girilirse (ör. Karma aşı = 365) randevu **Geldi** işaretlenince aşı karnesine kendiliğinden yazılır ve sonraki doz planlanır. **Aşı takvimi** sayfası 14 / 30 / 60 gün içinde zamanı gelen ve geciken aşıları listeler; her biri için hazır WhatsApp mesajı, "hatırlatıldı" işareti ve tek tıkla randevu. Aşı yapılınca eski kayıt listeden kendiliğinden düşer.
- **Muayene notu**: tarih, kilo, ateş, şikâyet / anamnez, bulgular, tanı, tedavi / reçete. Kilo gelişimi grafikle. Notları **yalnızca hekim** (owner / vet) görür.
- **Hekim + kuaför takvimi**: muayene ve kuaför (bakım) randevuları ayrı takvimde tutulur; aynı saatte biri muayenede, diğeri tıraşta olabilir. Aynı takvimde çakışma veritabanı seviyesinde engellenir. Haftalık görünüm, geldi / gelmedi / iptal.
- **Online randevu sayfası** (`/r/klinik-adi-xxxx`): hayvan sahibi hizmeti, günü ve boş saati seçer; hayvanının adı ve türünü yazar, talep gönderir; klinik panelden onaylar. Sahip ve hayvan kaydı yoksa kendiliğinden açılır (aynı telefon ve aynı hayvan adı tekrar kayıt açmaz). Klinik telefonu "acil durumda arayın" olarak gösterilir.
- **WhatsApp hatırlatma**: yarınki randevular ve zamanı gelen aşılar için hazır mesajla tek tık (`wa.me` bağlantısı, API ücreti yok).
- Ödeme ve **borç (veresiye) takibi**, açıklama alanı (mama, ilaç), aylık tahsilat raporu.
- Kurulumda işletme türüne göre örnek hizmetler: veteriner (muayene, karma / kuduz aşısı, parazit, mikroçip, kısırlaştırma), pet kuaför (kedi tıraşı, köpek banyo + tıraş, tırnak) veya ikisi birden.
- 14 gün ücretsiz deneme; süre dolunca salt okunur ve online randevu sayfası kapanır.

**KVKK**
- Hayvanlara ait sağlık bilgileri KVKK anlamında kişisel veri değildir; ama sahibin ad, telefon, adres bilgileri kişisel veridir. Bu yüzden sahip eklerken ve online talepte **aydınlatma + iletişim izni** kutusu zorunludur, izin zamanı kaydedilir. Özel nitelikli kişisel veri (insan sağlığı vb.) işlenmez.
- Muayene notları yalnızca `owner` / `vet` rolüne açık; `assistant` (resepsiyon / kuaför) rolü göremez (RLS).
- Sahibin ve hayvanlarının tüm verisini JSON olarak indirme (m.11) ve tek tuşla kalıcı silme (hayvanları, aşıları, muayeneleri, ödemeleriyle birlikte).
- Online randevu sayfası başka kimsenin adını göstermez, yalnızca dolu saatleri bilir; aynı telefondan 24 saatte en fazla 3 bekleyen talep.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/sahip` (hayvan sahibi aydınlatma + iletişim izni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.
- Not: Bu uygulama Bakanlığın resmî kayıt sistemlerinin (ör. aşı / ilaç bildirimleri, PetVet) yerine geçmez; resmî bildirimler ayrıca yapılmalıdır.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `vetplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `vetplan` klasörünü seç. Proje adını `vetplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://vetplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasının içeriğini Supabase **SQL Editor**'e yapıştırıp bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → kliniğini oluştur (işletme türü seç, örnek hizmetler eklenir) → **Hasta sahipleri**'nden bir sahip ve kedisini ekle → hayvan kartında aşı gir → **Takvim**'den "Karma aşı" randevusu ver, randevuda **Geldi** de (aşı karnesine düşer) → **Ayarlar**'daki online randevu bağlantısını gizli pencerede açıp randevu talep et → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar (varsayım, piyasada test edilmeli): **Muayenehane 449 ₺**, **Klinik 849 ₺**, **Hastane 1.499 ₺** / ay, KDV hariç; yıllıkta 2 ay ücretsiz.
- Ödeme alan kliniği şimdilik elle aktifleştir: Supabase **Table Editor → clinics** satırında `plan` (`tek` / `klinik` / `hastane`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Ek kullanıcı (hekim / resepsiyon) hesabı
Arayüzü henüz yok. Elle eklemek için: kişi kendi e-postasıyla kaydolsun (klinik oluşturmadan), sonra Supabase SQL Editor'de
`insert into clinic_users (clinic_id, user_id, role) values ('<klinik id>', '<kullanıcı id>', 'vet');`
(resepsiyon / kuaför için `'assistant'`: muayene notlarını göremez).

## Geliştirme
```bash
cd vetplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`clinics` → `clinic_users` (owner / vet / assistant) → `services` (lane: hekim / kuaför, vaccine_days), `clients` (hayvan sahipleri), `pets`, `appointments`, `vaccinations`, `exam_notes`, `payments`. `vaccine_due` görünümü her hayvanın her aşısının son dozunu verir (RLS geçerli). `check_refs` tetikleyicisi başka kliniğin sahibine / hayvanına / hizmetine bağlantıyı engeller. Online randevu `public_clinic`, `public_busy`, `request_appointment` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu üç fonksiyonu çağırabilir).
