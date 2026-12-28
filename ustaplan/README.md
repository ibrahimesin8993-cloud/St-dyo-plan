# UstaPlan

Su tesisatı, klima/kombi servisi, elektrik ve tadilat firmaları için teklif, iş emri, saha ekibi takvimi, malzeme ve garanti takibi SaaS'ı. Her firma kendi hesabıyla kaydolur; verisi diğer firmalardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Teklif** (`/t/...`): işçilik ve malzeme kalemleri, indirim, KDV, geçerlilik günü, garanti süresi. Bağlantı WhatsApp'tan gider; müşteri telefonunda açar, adını yazıp onaylar ya da reddeder, isterse PDF kaydeder. Teklif o sırada değiştiyse eski tutarla onay kabul edilmez. Onaylanan teklif kilitlenir.
- **Teklif → iş emri**: gün ve ekip seçilir; kalemler, indirim, KDV, kapora ve garanti süresi kendiliğinden geçer. Bir tekliften tek iş çıkar.
- **Saha takvimi**: ekipler alt alta, günler yan yana. Aynı ekip aynı anda iki işe yazılamaz (veritabanı seviyesinde engellenir), araya yol payı konur. Çok günlük iş (ör. 5 gün süren banyo) bütün günleri kapatır. Ekip doluysa iş kaybolmaz, ekipsiz kaydedilir ve Panel'de çıkar.
- **Ustanın telefon sayfası** (`/e/...`): şifre yok. Bugünün ve yarının işleri, yol tarifi, arıza notu, götürülecek malzeme. İşi başlatır, listeyi işaretler, kullandığı malzemeyi ve aldığı parayı yazar, ne yaptığını not eder, bitirir.
- **Malzeme**: alış ve satış fiyatı, stok, planlı işlere ayrılan miktar, "Alınacaklar" listesi. Başlayan iş stoktan düşer; işi geri alırsan stok da geri gelir. İş ve teklif başına maliyet ve kalan tutar (müşteri ve ekip görmez).
- **Garanti**: iş bitince işçilik ve ürün garantisi başlar, müşterinin iş sayfasında seri numarasıyla garanti belgesi oluşur. Müşteri oradan garanti talebi gönderir; "Garanti işi aç" ile ücretsiz iş yazılır.
- **Bakım hatırlatma**: müşterinin klima, kombi gibi cihazları ve bakım aralığı. Zamanı gelince Panel'de ve Garanti sayfasında çıkar, WhatsApp'tan hatırlatılır.
- **Online arıza ve keşif talebi** (`/r/firma-adi-xxxx`): müşteri hizmeti seçer (sabit fiyat, başlayan fiyat ya da keşif), boş saatleri görür, derdini ve adresini yazar. Sen onaylarsın ya da kendiliğinden onaylanır.
- **Müşterinin iş sayfası** (`/d/...`): randevu, kalemler, ödeme bilgisi, süresi içinde iptal, yapılanlar, garanti belgesi, 1–5 yıldız puan.
- **Tahsilat**: kapora, nakit, havale, kart, iade; ekipteki nakit ve "teslim aldım"; borcu olana hesabı WhatsApp'tan gönderme.
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder), online sayfa, teklif onayı ve ekip işlemleri kapanır.

**KVKK**
- Müşterinin adı, telefonu, adresi, varsa kapı kodu, cihazları, teklif, iş, garanti ve ödeme kayıtları tutulur. Özel nitelikli veri (sağlık vb.) işlenmez; formlarda yazılmaması için uyarı vardır.
- **Kapı kodu ve müşteri telefonu, usta sayfasında yalnızca iş günü ve iş bitene kadar görünür.** WhatsApp mesajlarına hiç yazılmaz.
- Usta bağlantısını bilen herkes o ekibin bugün ve yarınki adreslerini görür. Ekipten biri ayrılırsa **Ekipler → Bağlantıyı yenile** de; eskisi açılmaz olur.
- Teklif sayfasında müşterinin adı ve ilçesi yazar, açık adres ve telefon yazmaz. İş sayfasında ad ve adres hiç yoktur. Bu sayfalar arama motorlarına kapalıdır.
- Online formda aydınlatma metni onayı zorunludur; izin zamanı kaydedilir.
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca firma sahibi (`owner`) yapabilir; deneme bitse de yapabilir. Fatura ve garanti kayıtlarını saklama yükümlülüğün olabilir, silmeden önce mali müşavirine sor.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `ustaplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `ustaplan` klasörünü seç. Proje adını `ustaplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://ustaplan.vercel.app`; ad doluysa Vercel başka bir adres verir). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → firmanı oluştur (örnek hizmet ve malzemeler eklenir) → **Teklif hazırla** ile kendi numarana bir teklif yaz → **Göndermeye hazırla** → müşteri sayfasını telefonunda aç, onayla → **Panel**'de "Gün ver" de, bugünü seç → **Ekipler**'deki bağlantıyı telefonunda aç, işi başlat ve bitir → müşteri sayfasında garanti belgesini gör.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 449 ₺** (2 ekibe kadar), **Pro 899 ₺** (8 ekibe kadar), **Sınırsız 1.699 ₺** / ay, KDV hariç. Ekip sınırı ve plana göre özellik farkı şimdilik uygulamada zorlanmaz.
- Ödeme alan firmayı şimdilik elle aktifleştir: Supabase **Table Editor → firms** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Ofis çalışanı hesabı
Arayüzü henüz yok. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (firma oluşturmadan), sonra Supabase SQL Editor'de
`insert into firm_users (firm_id, user_id, role) values ('<firma id>', '<kullanıcı id>', 'staff');`
Çalışan teklif, iş, malzeme, müşteri, izin ve ödeme girebilir (maliyetleri de görür); ekipleri, hizmet fiyatlarını ve ayarları değiştiremez, müşteriyi kalıcı silemez.

## Bilinen sınırlar
- Örnek hizmet ve malzeme fiyatları varsayımdır; kendi fiyatlarınla değiştir.
- Bağlantıdan verilen onay kayıt altına alınır (ad, zaman, tutar) ama **elektronik imza değildir**. Büyük işlerde ayrıca ıslak imzalı sözleşme yap.
- Garanti belgesi bilgilendirme amaçlıdır; mevzuattaki zorunlu garanti belgesinin ve üretici garantisinin yerine geçmez.
- Aynı ekip çok günlük işin ortasında başka işe yazılamaz. Araya iş almak gerekirse uzun işi kısalt ya da başka ekip aç.
- Teklifli işte ustanın sahada eklediği malzeme müşterinin tutarını değiştirmez. Fark alınacaksa iş kartında fiyatını sen yaz.
- Stok maliyeti kaleme yazıldığı andaki alış fiyatıdır. e-Fatura, usta yevmiyesi ve SGK hesabı yok.
- Ekibin konumu izlenmez. Fotoğraf yüklenmez.
- Online ödeme yok; nakit, havale ya da kendi POS cihazınla alınır, panelden ya da usta sayfasından işaretlenir.

## Geliştirme
```bash
cd ustaplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`firms` → `firm_users` (owner / staff) → `teams` (`token` = telefon sayfası), `leaves`, `services` (sabit / başlayan / keşif), `materials` + `stock_moves`, `customers` → `addresses`, `devices` (bakım aralığı), `quotes` + `quote_items` (`token` = teklif sayfası), `jobs` + `job_items` (ekip başına çakışma engeli `jobs`'ta, `warranty_of` = garanti işi, `token` = müşteri sayfası), `payments` (`quote_id` = kapora, `team_id` doluysa yerinde alınmış). Görünümler: `quote_totals`, `job_totals`, `customer_stats`, `material_stock`, `warranties`, `device_due`. Kayıt `save_quote`, `quote_to_job`, `save_items` ile yapılır. Giriş yapmamış müşteri yalnızca `public_firm`, `public_slots`, `request_job`, `public_quote`, `answer_quote`, `public_job`, `cancel_job`, `rate_job`, `claim_warranty`; ekip yalnızca `team_day`, `team_status`, `team_check`, `team_material`, `team_collect` fonksiyonlarını çağırabilir.
