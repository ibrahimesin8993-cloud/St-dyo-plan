# SahaPlan

Halı saha, tenis kortu ve padel kortu işletmeleri için saatlik saha rezervasyonu, abonman ve kapora takibi SaaS'ı. Her tesis kendi hesabıyla kaydolur; verisi diğer tesislerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Saha takvimi**: günlük görünüm, her saha / kort ayrı sütun, saat saat. Boş hücreye tıklayıp rezervasyon yaz. Aynı sahada çakışan rezervasyon veritabanı seviyesinde engellenir.
- **Gündüz / akşam fiyatı**: her sahaya ayrı fiyat ve "akşam (ışıklı) fiyatı şu saatten sonra" ayarı; ücret saate göre kendiliğinden gelir. Seans süresi 60 / 90 / 120 dk (padel için 90).
- **Abonman takımlar**: "her Salı 21:00, 1. saha" bir kez girilir, önümüzdeki 8 hafta takvime işlenir. Dolu haftalar atlanır ve hangileri olduğu söylenir; tek tuşla 8 hafta daha uzat, abonmanı bitirince ileri tarihli maçlar iptal olur.
- **Kapora**: online talepte tesisin belirlediği kapora istenir, IBAN bilgisi oyuncuya gösterilir. Havale gelince panelde "Kapora alındı, onayla" → rezervasyon kesinleşir. Gelmeyen takımın kaporası yanar (bakiyeden düşülmez).
- **Online rezervasyon sayfası** (`/r/tesis-adi-xxxx`): oyuncu sahayı, günü ve boş saati seçer, ad / telefon / takım adı yazıp talep gönderir. Başkalarının adı görünmez, yalnızca dolu saatler bilinir. Aynı telefondan 24 saatte en fazla 3 bekleyen talep.
- **WhatsApp**: yarınki maçlar için hatırlatma ve online talepler için "kapora iste" mesajı tek tık (`wa.me`, API ücreti yok).
- Müşteri / takım kartı: maç geçmişi, gelmedi sayısı, ödemeler, borç / avans. Aylık ödeme raporu (kart / nakit / havale, kapora kısmı ayrı).
- Panel: bugünkü doluluk yüzdesi, kapora bekleyen talepler, aylık tahsilat, alacaklar, gelmeme oranı.
- 14 gün ücretsiz deneme, süre dolunca salt okunur ve online sayfa kapanır.

**KVKK**
- Özel nitelikli (sağlık vb.) kişisel veri **işlenmez**. Müşteri kartında yalnızca ad, telefon, takım adı, e-posta, rezervasyon ve ödeme bilgisi var.
- Müşteri eklerken "aydınlatıldı, WhatsApp hatırlatma izni var" kutusu; online formda aydınlatma metni onayı zorunlu. İzin zamanı kaydedilir.
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca işletme sahibi (`owner`) yapabilir; personel (`staff`) yapamaz (RLS ile de engelli).
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (oyuncu aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `sahaplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `sahaplan` klasörünü seç. Proje adını `sahaplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://sahaplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → tesisini oluştur (tür seç, örnek sahalar eklenir) → **Ayarlar**'da kapora tutarını ve IBAN bilgisini yaz → online rezervasyon bağlantısını gizli pencerede açıp kendine saha kirala → **Panel**'de "Kapora alındı, onayla" de → **Abonmanlar**'dan haftalık bir takım ekle ve takvimde 8 haftanın işlendiğini gör.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Tek saha 349 ₺**, **Pro 649 ₺** (4 sahaya kadar), **Tesis 1.199 ₺** (sınırsız saha) / ay, KDV hariç.
- Ödeme alan tesisi şimdilik elle aktifleştir: Supabase **Table Editor → venues** satırında `plan` (`tek` / `pro` / `tesis`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu; kaporanın da online (iyzico) alınması.

## Personel hesabı
Arayüzü henüz yok. Elle eklemek için: personel kendi e-postasıyla kaydolsun (tesis oluşturmadan), sonra Supabase SQL Editor'de
`insert into venue_users (venue_id, user_id, role) values ('<tesis id>', '<kullanıcı id>', 'staff');`
Personel rezervasyon, abonman ve ödeme girebilir; ayarları değiştiremez ve müşteriyi kalıcı silemez.

## Bilinen sınırlar
- Kapanış saati en geç 24:00. Gece 01:00-02:00'ye kadar açık tesisler bu saatleri şimdilik ertesi günün takviminde ayrı girmeli.
- Online kapora ödemesi yok; havale / elden alınır, panelden işaretlenir.

## Geliştirme
```bash
cd sahaplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`venues` → `venue_users` (owner / staff) → `fields` (sahalar), `customers`, `subscriptions` (abonman), `bookings` (saha başına çakışma engeli), `payments` (kapora / ücret). `customer_balance` görünümü bakiyeyi hesaplar. `fill_subscription` abonmanı takvime işler. Başka tesisin sahasına / müşterisine bağlantı `check_refs` tetikleyicisiyle engellenir. Online rezervasyon `public_venue`, `public_busy`, `request_booking` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu üç fonksiyonu çağırabilir).
