# TemizlikPlan

Ev, ofis, bina temizliği ve koltuk/halı yıkama firmaları için ekip ve iş planı, adres kartları, periyodik iş ve tahsilat takibi SaaS'ı. Her firma kendi hesabıyla kaydolur; verisi diğer firmalardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Haftalık plan**: ekipler alt alta, günler yan yana. Boş yere dokun, işi ekle. Aynı ekip aynı anda iki adrese yazılamaz (veritabanı seviyesinde engellenir); iki iş arasına yol payı konur.
- **Ekip doluysa iş kaybolmaz**: iş ekipsiz kaydedilir, Panel'de "ekip atanmayı bekleyen işler"de çıkar. Hangi ekibin boş olduğu seçim listesinde yazar.
- **Periyodik iş**: her hafta, 2–8 haftada bir, haftanın birden çok günü. Önümüzdeki 8 haftanın işleri kendiliğinden açılır. Kuralı değiştirince sonraki işler yenilenir; elle taşınan, iptal edilen ya da ödemesi alınmış günlere dokunulmaz. Firma tatil günlerinde iş açılmaz.
- **Adres kartı**: bir müşterinin evi, ofisi, yazlığı ayrı. Büyüklük, kapı kodu / anahtar, dikkat edilecekler, harita bağlantısı.
- **Ekibin telefon sayfası** (`/e/...`): şifre yok. Ekip bugünün ve yarının işlerini, yol tarifini görür; işi başlatır, kontrol listesini işaretler, bitirir, kapıda aldığı parayı yazar.
- **Tahsilat**: iş bitince tutar müşterinin borcuna yazılır. Nakit, havale, kart; iade; ekipteki nakit ve "teslim aldım". Borcu olana hesabı WhatsApp'tan gönder.
- **Online talep sayfası** (`/r/firma-adi-xxxx`): müşteri hizmeti seçer (iş başı, m² ya da adet), fiyatı, süreyi ve boş saatleri görür, adresini yazar. Hangi ekibin nerede olduğu görünmez. Sen onaylarsın ya da kendiliğinden onaylanır.
- **Müşterinin iş sayfası** (`/d/...`): randevu, tutar, ödeme bilgisi, süresi içinde iptal, yapılanların listesi ve 1–5 yıldız puan.
- **WhatsApp**: hatırlatma, onay, ödeme ve günlük plan mesajları tek tık (`wa.me`, API ücreti yok).
- Ekip izinleri, firma tatilleri, ek iş tutarı, "45 gündür çağırmayanlar" listesi.
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder), online sayfa ve ekip işlemleri kapanır.

**KVKK**
- Müşterinin adı, telefonu, adresi, varsa kapı kodu, iş ve ödeme kayıtları tutulur. Özel nitelikli veri (sağlık vb.) işlenmez; notlara ve izin açıklamasına yazılmaması için formlarda uyarı vardır.
- **Kapı kodu ve müşteri telefonu, ekip sayfasında yalnızca iş günü ve iş bitene kadar görünür.** WhatsApp mesajlarına hiç yazılmaz.
- Ekip bağlantısını bilen herkes o ekibin bugün ve yarınki adreslerini görür. Ekipten biri ayrılırsa **Ekipler → Bağlantıyı yenile** de; eskisi açılmaz olur.
- Müşterinin iş sayfasında ad ve adres gösterilmez. Online formda aydınlatma metni onayı zorunludur; izin zamanı kaydedilir.
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca firma sahibi (`owner`) yapabilir; deneme bitse de yapabilir.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `temizlikplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `temizlikplan` klasörünü seç. Proje adını `temizlikplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://temizlikplan.vercel.app`). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → firmanı oluştur (örnek hizmetler ve ekipler eklenir) → **Hizmetler**'de fiyatlarını yaz → **Ekipler**'de adları ve telefonları gir → **İş ekle** ile bugüne bir iş yaz → ekip bağlantısını telefonunda aç, işi başlat, bitir, parayı yaz → **Panel**'de nakdi teslim al.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 399 ₺** (2 ekibe kadar), **Pro 799 ₺** (8 ekibe kadar), **Sınırsız 1.499 ₺** / ay, KDV hariç. Ekip sınırı ve plana göre özellik farkı şimdilik uygulamada zorlanmaz.
- Ödeme alan firmayı şimdilik elle aktifleştir: Supabase **Table Editor → firms** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Ofis çalışanı hesabı
Arayüzü henüz yok. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (firma oluşturmadan), sonra Supabase SQL Editor'de
`insert into firm_users (firm_id, user_id, role) values ('<firma id>', '<kullanıcı id>', 'staff');`
Çalışan iş, müşteri, izin ve ödeme girebilir; ekipleri, hizmet fiyatlarını ve ayarları değiştiremez, müşteriyi kalıcı silemez.

## Bilinen sınırlar
- Örnek hizmet fiyatları ve süreleri varsayımdır; kendi fiyatlarınla değiştir.
- Periyodik işler, biri Panel'i ya da Periyodik işler sayfasını açtıkça ileriye doğru tamamlanır. Yedi haftadan uzun süre hiç açılmazsa takvim boşalır; ilk açılışta yeniden dolar.
- Ekip yevmiyesi / maaş ve SGK hesabı, malzeme stoğu ve e-fatura yok; tahsilat listesi mali müşavirin için takip kaydıdır.
- Ekibin konumu izlenmez. Fotoğraf yüklenmez.
- Online ödeme yok; nakit, havale ya da kendi POS cihazınla alınır, panelden ya da ekip sayfasından işaretlenir.

## Geliştirme
```bash
cd temizlikplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`firms` → `firm_users` (owner / staff) → `teams` (ekipler, `token` = telefon sayfası), `leaves` (ekip izni; ekip boşsa firma tatili), `services` (birim fiyat, süre, kontrol listesi), `customers` → `addresses` (adres kartı), `plans` (periyodik kural), `jobs` (iş; ekip başına çakışma engeli burada, `token` = müşteri sayfası), `payments` (`team_id` doluysa kapıda alınmış, `handed_at` = teslim edildi). `job_totals` ve `customer_stats` görünümleri hesabı ve bakiyeyi hesaplar. Periyodik işler `save_plan`, `fill_plan`, `fill_plans` ile açılır. Giriş yapmamış müşteri yalnızca `public_firm`, `public_slots`, `request_job`, `public_job`, `cancel_job`, `rate_job`; ekip yalnızca `team_day`, `team_status`, `team_check`, `team_collect` fonksiyonlarını çağırabilir.
