# ServisPlan

Oto servis, tamirhane, lastikçi ve oto yıkamalar için araç, iş emri ve randevu SaaS'ı. Her işletme kendi hesabıyla kaydolur; verisi diğer işletmelerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Plaka ile araç kartı**: marka, model, yıl, yakıt, şasi no (VIN), kilometre, **lastik oteli** notu (depodaki lastikler) ve tüm servis geçmişi. Plaka nasıl yazılırsa yazılsın (`34 abc 123`, `34ABC123`) aynı araç bulunur.
- **İş emri**: araç kabulünde geliş km ve müşteri şikâyeti; **parça ve işçilik kalemleri** (miktar, birim fiyat, %0 / 1 / 10 / 20 KDV, "fiyat KDV dahil" seçeneği), iskonto, otomatik toplam. Durumlar: Kabul → İşlemde → Parça bekliyor → Hazır → Teslim. Yazdır / PDF.
- **Müşteri bağlantısı** (`/d/<gizli-anahtar>`): WhatsApp'tan gönderilir; müşteri aracın durumunu, kalemleri ve tutarı görür, **teklifi tek tıkla onaylar**. Bu sayfada müşterinin adı ve telefonu yer almaz. Kalem değişince onay sıfırlanır.
- **Bakım hatırlatma**: teslimde sonraki bakım km'si ve tarihi kaydedilir (hizmetteki bakım aralığından, ör. 15.000 km / 12 ay, kendiliğinden önerilir). Tarihi 30 gün içinde gelen araçlar panelde listelenir; tek tıkla WhatsApp mesajı ve "gönderildi" işareti.
- **Lift / kanal / yıkama alanı takvimi**: işletme aynı anda kaç araca bakabiliyorsa o kadar alan; aynı alanda çakışma veritabanı seviyesinde engellenir, randevu ilk boş alana yerleşir.
- **Online randevu sayfası** (`/r/isletme-adi-xxxx`): müşteri hizmeti, günü, boş saati seçer, plakasını yazıp talep gönderir; işletme panelden onaylar. Randevudan tek tıkla iş emri açılır (hizmet işçilik kalemi olarak gelir).
- **WhatsApp**: randevu hatırlatma, teklif gönderme, "aracınız hazır", bakım hatırlatma (`wa.me` bağlantısı, API ücreti yok)
- Tahsilat (kart / nakit / havale, iş emrine bağlı), müşteri borç / avans, aylık ödeme raporu
- Panel: atölyedeki araçlar, bugünkü randevular, online talepler, bakımı yaklaşan araçlar, alacaklar
- Şahıs / şirket (filo) müşteri, fatura için VKN / TCKN alanı
- 14 gün ücretsiz deneme, süre dolunca salt okunur (online randevu ve teklif onayı da kapanır)

**KVKK**
- Bu sektörde özel nitelikli (sağlık vb.) veri işlenmez; plaka, şasi no ve servis geçmişi kişisel veridir. Müşteri eklerken ve online talepte **aydınlatma + iletişim (hatırlatma) izni** kutusu zorunlu, zamanı kaydedilir.
- Müşterinin tüm verisini (araçlar, iş emirleri ve kalemleri, randevular, ödemeler) JSON olarak indirme (m.11) ve tek tuşla kalıcı silme
- Online randevu sayfası başka müşterilerin adını / plakasını göstermez, yalnızca dolu saatleri bilir; aynı telefondan 24 saatte en fazla 3 bekleyen talep. Online talepte yazılan plaka başka bir müşterinin kartındaysa o karta **bağlanmaz**, işletme elle bağlar.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma + iletişim izni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.
- Fatura / e-Arşiv bu uygulamada kesilmez; muhasebe programınızda kesin ve yasal saklama sürelerine uyun.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `servisplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `servisplan` klasörünü seç. Proje adını `servisplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://servisplan.vercel.app`). Müşteriye giden iş emri bağlantıları bu adresle oluşur.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasının içeriğini Supabase **SQL Editor**'e yapıştırıp **Run** de.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → işletmeni oluştur (tür ve lift sayısı seç, örnek hizmetler eklenir) → **Araçlar**'dan bir plaka ekle → **İş emri aç**, parça ve işçilik ekle → **Müşteri sayfası** bağlantısını telefonda açıp onayla → **Hazır** → **Aracı teslim et**. **Ayarlar**'daki online randevu bağlantısını gizli pencerede açıp kendine randevu talep et → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar (varsayım, piyasada test edilmeli): **Tek 399 ₺**, **Pro 749 ₺**, **Zincir 1.499 ₺** / ay, KDV hariç.
- Ödeme alan işletmeyi şimdilik elle aktifleştir: Supabase **Table Editor → shops** satırında `plan` (`tek` / `pro` / `zincir`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Usta / danışma hesabı
Arayüzü henüz yok. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (işletme oluşturmadan), sonra Supabase SQL Editor'de
`insert into shop_users (shop_id, user_id, role) values ('<işletme id>', '<kullanıcı id>', 'usta');` (`usta` veya `danisma`). Ayarları yalnızca hesap sahibi değiştirebilir.

## Geliştirme
```bash
cd servisplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`shops` → `shop_users` (owner / usta / danisma) → `services` (bakım aralığı km / ay), `clients`, `vehicles` (plaka işletme içinde tekil), `appointments` (alan = lift / kanal), `work_orders` (işletme içinde sıra no, müşteri bağlantı anahtarı, sonraki bakım), `work_order_lines` (parça / işçilik, KDV), `payments`. Görünümler: `work_order_totals` (tutarlar), `maintenance_due` (her aracın son teslimindeki bakım bilgisi). Başka işletmenin kaydına bağlantı `check_refs` tetikleyicisiyle engellenir.

Giriş yapmamış kullanıcı yalnızca şu fonksiyonları çağırabilir: `public_shop`, `public_busy`, `request_appointment` (online randevu) ve `public_work_order`, `approve_work_order` (müşteri bağlantısı).
