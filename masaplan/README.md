# MasaPlan

Restoran, kafe ve meyhaneler için masa rezervasyonu, online rezervasyon sayfası ve gelmeyen misafir takibi SaaS'ı. Her işletme kendi hesabıyla kaydolur; verisi diğer işletmelerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Masa planı**: her masa bir satır, saatler yan yana; üstte saat saat toplam kişi sayısı (mutfak yükü). Boş saate dokun, o masa ve saatle rezervasyon açılsın. Aynı masada çakışan rezervasyon veritabanı seviyesinde engellenir.
- **Masa önerisi ve birleştirme**: kişi sayısına uyan en küçük boş masa kendiliğinden seçilir; kalabalık grup için birden çok masa işaretlenir, eksik sandalye varsa uyarır.
- **Salon**: şu an hangi masa dolu, kaç dakikadır oturuyorlar, sıradaki rezervasyon kaçta. Kapıdan gelen misafiri oturt, "Kalktı" deyince masa boşalır. Açık kalan ekran dakikada bir yenilenir.
- **Online rezervasyon sayfası** (`/r/isletme-adi-xxxx`): misafir kişi sayısını, günü, isterse bölümü (bahçe, teras...) ve boş saati seçer; uygun masa kendiliğinden ayrılır. Kimin hangi masada olduğu görünmez.
- **Misafirin kendi sayfası** (`/d/...`): "Geliyorum" der, süresi içinde kendisi iptal eder; masa hemen boşalır.
- **Gelmedi takibi**: geciken misafirler panelde ayrı çıkar, "Yolda mısınız?" mesajı tek tık. Kim kaç kez gelmedi, kaç sandalye boş kaldı, hangi gün ve hangi kanaldan daha çok gelinmiyor. Son bir yılda belirlediğin sayı kadar (varsayılan 2) gelmeyenin online rezervasyonu kendiliğinden onaylanmaz, sana sorulur.
- **Kapora**: "8 kişiden itibaren kişi başı 300 ₺" gibi kural. Havale gelince "kapora alındı, onayla". Gelmeyenin kaporası yanar, gelenin hesabından düşer.
- **Gece yarısından sonra kapanan yerler**: 02:00'ye kadar açık meyhanede 00:30 rezervasyonu doğru akşamın planında durur.
- **WhatsApp**: teyit, gecikme ve kapora mesajları tek tık (`wa.me`, API ücreti yok).
- Misafir kartı: geliş / gelmeme / iptal geçmişi, cari borç, ödemeler. Aylık ödeme raporu (kart / nakit / havale, iadeler düşülmüş).
- Mutfak sınırı (yarım saatte en fazla kişi), kapalı günler, son rezervasyon saati, online en fazla kişi ayarları.
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder) ve online sayfa kapanır.

**KVKK**
- Özel nitelikli kişisel veri **işlenmez**. Alerji de sağlık verisidir: formlarda ve not alanlarında "alerji yazmayın, sözlü söyleyin" uyarısı var.
- Misafir eklerken "aydınlatıldı, WhatsApp izni var" kutusu; online formda aydınlatma metni onayı zorunlu. İzin zamanı kaydedilir.
- Gelmedi kaydının tutulduğu ve online onayı etkilediği aydınlatma metninde açıkça yazar.
- Misafirin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca işletme sahibi (`owner`) yapabilir; deneme bitse de yapabilir.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/misafir` (misafir aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Fiyat Etiketi Yönetmeliği:** 30 Ocak 2026 değişikliğiyle restoranlarda servis, masa ve kuver ücreti alınması yasaklandı ([özet](https://www.alomaliye.com/2026/01/30/restoranlarda-servis-kuver-ve-masa-ucreti-yasaklandi/)). Bu yüzden kapora ayrı bir ücret değil, hesaptan düşülen ön ödeme olarak kurgulandı. Gelmeyen misafirin kaporasının yanması ve iade koşulları için kendi avukatınıza danışın.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `masaplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `masaplan` klasörünü seç. Proje adını `masaplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://masaplan.vercel.app`). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → işletmeni oluştur (tür seç, örnek masalar eklenir) → **Ayarlar**'da telefon, adres ve kapora kuralını yaz → online rezervasyon bağlantısını telefonunda açıp masa ayırt → **Masa planı**'nda gör → **Salon**'da "Oturdu" ve "Kalktı" de.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 449 ₺** (15 masaya kadar), **Pro 899 ₺** (50 masaya kadar), **Sınırsız 1.699 ₺** / ay, KDV hariç. Masa sınırı şimdilik uygulamada zorlanmaz.
- Ödeme alan işletmeyi şimdilik elle aktifleştir: Supabase **Table Editor → restaurants** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu; kaporanın da online alınması.

## Personel hesabı
Arayüzü henüz yok. Elle eklemek için: personel kendi e-postasıyla kaydolsun (işletme oluşturmadan), sonra Supabase SQL Editor'de
`insert into restaurant_users (restaurant_id, user_id, role) values ('<işletme id>', '<kullanıcı id>', 'staff');`
Personel rezervasyon, masa ve ödeme girebilir; ayarları değiştiremez ve misafiri kalıcı silemez.

## Bilinen sınırlar
- Adisyon / yazarkasa programı değildir: hesap tutarı isteğe bağlı bir takip kaydıdır, POS bağlantısı yok.
- Online rezervasyon tek masaya yapılır; masa birleştirmek gereken kalabalık gruplar işletmeyi arar ("online en fazla kişi" ayarı).
- Online kapora ödemesi yok; havale / elden alınır, panelden işaretlenir.
- Kapanış en geç 05:00.

## Geliştirme
```bash
cd masaplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`restaurants` → `restaurant_users` (owner / staff) → `tables` (masalar), `closures` (kapalı günler), `customers` (misafirler), `reservations`, `reservation_tables` (rezervasyonun masaları; masa başına çakışma engeli burada), `payments` (kapora / hesap / iade). `customer_stats` görünümü geliş, gelmeme ve cari bakiyeyi hesaplar. `reservation_tables` satırındaki saat ve durum tetikleyiciyle rezervasyondan kopyalanır. Panel `save_reservation` ve `close_reservation` ile yazar (RLS geçerli). Giriş yapmamış misafir yalnızca `public_restaurant`, `public_slots`, `request_reservation`, `public_reservation` ve `reservation_reply` fonksiyonlarını çağırabilir.
