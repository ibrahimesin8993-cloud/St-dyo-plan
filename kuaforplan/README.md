# KuaförPlan

Kadın kuaförleri, erkek berberleri ve unisex salonlar için randevu, personel, prim ve sadakat takibi SaaS'ı. Her salon kendi hesabıyla kaydolur; verisi diğer salonlardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Personel bazlı günlük takvim**: her usta ayrı sütunda; aynı ustaya çakışan randevu verilemez (veritabanı seviyesinde), farklı ustalara aynı saat verilebilir. Her personelin çalıştığı günler ayrı ayarlanır.
- **Online randevu sayfası** (`/r/salon-adi-xxxx`): müşteri hizmeti, ustayı (ya da "Fark etmez") ve boş saati seçip talep gönderir. "Fark etmez" seçilirse o saatte boş olan ilk ustaya yazılır. Salon panelden onaylar.
- **WhatsApp hatırlatma**: yarınki randevular için hazır mesajla tek tık; bugün doğum günü olan müşteriye tebrik mesajı (API ücreti yok, `wa.me` bağlantısı)
- **Prim hesabı**: ay ay her personelin iş sayısı, cirosu, prim yüzdesi ve prim tutarı ("geldi" işaretlenen randevulardan)
- **Sadakat kartı**: "her 10 gelişte 1 ücretsiz fön" gibi kampanya; müşteri kartında damga görünümü ve hediye hakkı. Hediye randevular ücretsizdir ve prime girmez.
- Müşteri kartı: ziyaret geçmişi, tercih / renk formülü notu, veresiye (borç / avans), ödeme alma
- Hizmetler (süre + fiyat), aylık kasa raporu (kart / nakit / havale)
- Panel: bugünkü randevular, onay bekleyen talepler, bugünkü ciro, aylık kasa, veresiye listesi
- Roller: `owner` (salon sahibi) her şeyi yapar; `calisan` randevu ve müşteri işlemlerini yapar ama personel, prim oranı, hizmet ve ayarları değiştiremez, prim raporunu görmez
- 14 gün ücretsiz deneme, süre dolunca salt okunur ve online randevu kapanır

**KVKK**
- Bu uygulama **sağlık verisi işlemez**. Müşteri notu alanında "sağlık bilgisi yazma" uyarısı var.
- Müşteri eklerken ve online talepte aydınlatma / iletişim onayı kutusu zorunlu; onay zamanı kaydedilir
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve tek tuşla kalıcı silme
- Online randevu sayfası başka müşterilerin adını, personelin telefonunu veya prim oranını göstermez; yalnızca dolu saatleri bilir. Aynı telefondan 24 saatte en fazla 3 bekleyen talep.
- Kampanya mesajı (ticari ileti) göndermek için ayrıca İYS kaydı ve onay gerekir; uygulama yalnızca randevu hatırlatması için mesaj hazırlar.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `kuaforplan` klasöründedir. StüdyoPlan, DanışanPlan ve KursPlan'dan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `kuaforplan` klasörünü seç. Proje adını `kuaforplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://kuaforplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. Görmezsen `supabase/migrations/0001_init.sql` dosyasının içeriğini Supabase **SQL Editor**'e yapıştırıp **Run** de.
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → salonunu oluştur (salon türü ve adın; örnek hizmetler eklenir, sen ilk personel olursun) → **Personel ve prim**'den bir usta daha ekle → **Ayarlar**'daki online randevu bağlantısını gizli pencerede açıp kendine randevu talep et → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar: Tek koltuk 299 ₺, Salon 549 ₺, Büyük salon 999 ₺ / ay (**varsayım**, piyasada test edilmeli; KDV hariç).
- Ödeme alan salonu şimdilik elle aktifleştir: Supabase **Table Editor → salons** satırında `plan` (`tek` / `salon` / `zincir`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu. Plan başına personel sınırı henüz uygulanmıyor.

## Çalışan hesabı
Arayüzü henüz yok. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (salon oluşturmadan), sonra Supabase SQL Editor'de
`insert into salon_users (salon_id, user_id, role) values ('<salon id>', '<kullanıcı id>', 'calisan');`

## Geliştirme
```bash
cd kuaforplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`salons` → `salon_users` (owner / calisan) → `staff` (personel, prim yüzdesi, çalışma günleri), `services`, `customers`, `appointments` (personel bazlı çakışma engeli, `reward` = sadakat hediyesi), `payments`. Online randevu `public_salon`, `public_busy`, `request_appointment` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu üç fonksiyonu çağırabilir).
