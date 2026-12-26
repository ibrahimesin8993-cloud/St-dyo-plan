# PansiyonPlan

Pansiyon, butik otel, bungalov, apart ve kamp işletmeleri için oda takvimi, komisyonsuz online rezervasyon, kapora ve KBS takibi SaaS'ı. Her tesis kendi hesabıyla kaydolur; verisi diğer tesislerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Oda takvimi**: her oda bir satır, üç hafta yan yana. Boş güne dokun, o oda ve tarihle rezervasyon açılsın. Aynı oda aynı gece iki kez satılamaz (veritabanı seviyesinde engellenir); çıkış günü yeni misafir girebilir.
- **Rezervasyon**: tarih ve kişi sayısını yaz, boş odaları toplam fiyatıyla gör; gruba uyan en küçük oda önerilir. Aile ya da grup için birden çok oda işaretlenir, yatak yetmezse uyarır. Telefon, kapı, Booking.com, Airbnb kaynağı ayrı yazılır.
- **Fiyatlar**: gecelik fiyat, cuma ve cumartesi fiyatı, sezon / bayram yüzdesi ve en az gece kuralı. Tutar gece gece hesaplanır.
- **Online rezervasyon sayfası** (`/r/tesis-adi-xxxx`): misafir boş oda türlerini toplam fiyatıyla görür, odayı ayırtır. Kimin hangi odada olduğu görünmez. Fiyat o sırada değiştiyse yeniden sorulur.
- **Kapora**: toplamın yüzde kaçı istenecek ve oda kaç saat tutulacak, sen belirlersin. Kapora gelmezse oda kendiliğinden yeniden satışa açılır. Gelmeyenin kaporası yanar; iptalde "iade" ya da "yandı" diye işaretlersin.
- **Misafirin kendi sayfası** (`/d/...`): ödeme bilgisi, yol tarifi ve kapı kodu (yalnızca onaylı rezervasyonda), süresi içinde iptal. Konaklayanların kimlik bilgisini gelmeden kendisi yazar.
- **KBS listesi**: kimin girişi, kimin çıkışı bildirilmedi, kimin kimlik bilgisi eksik. Hatalı T.C. kimlik numarası kabul edilmez. Numaraya dokununca kopyalanır.
- **Hesap ve çıkış**: konaklama, ekstralar (minibar, transfer), kapora ve kalan tek yerde. Çıkışta kalanı tahsil et ya da borca yaz. Erken çıkışta kalan geceler satışa açılır.
- **Temizlik listesi**: çıkış yapılan oda kendiliğinden düşer; bugün girişi olan oda işaretli görünür.
- **WhatsApp**: kapora, varış ve teşekkür mesajları tek tık (`wa.me`, API ücreti yok).
- Panelde bu gece dolu oda, aylık doluluk, tahsilat ve alacak. Odayı satışa kapatma (boya, arıza).
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder) ve online sayfa kapanır.

**KBS hakkında önemli not:** Uygulama **KBS'ye bağlanmaz ve bildirim göndermez**. Bildirimi Emniyet ya da Jandarma'nın KBS ekranından tesis yapar, burada "bildirdim" diye işaretler. 1774 sayılı Kimlik Bildirme Kanunu kayıtların günü gününe tutulmasını ve anlık bildirilmesini ister; bildirmeyene idari para cezası uygulanır ([özet, 2026 tutarları](https://oner.av.tr/konaklama-kimlik-bildirme-cezasi-itiraz/)).

**KVKK**
- **Kimlik fotokopisi ya da fotoğrafı yüklenemez.** Kişisel Verileri Koruma Kurulu'nun 2025/2120 sayılı ilke kararı (9 Aralık 2025 Resmî Gazete) konaklama tesislerinin kimlik fotokopisi almasını hukuka aykırı saydı ([metin](https://www.alomaliye.com/2025/12/09/turizm-ve-otelcilik-sektorunde-konaklama-hizmeti-alan-kisilerin-t-c-kimlik-belgesi-fotokopisinin-kaydedilmesi/)). Yalnızca yazılı bilgi tutulur, "kimliği gördüm" diye işaretlenir.
- Kimlik ve pasaport numaraları, belirlediğin süre (varsayılan 365 gün) dolunca bir sonraki çıkış işleminde kendiliğinden silinir. Bu süre bir varsayımdır; konaklama belgesi ve kayıt defteri için yasal saklama süreleri ayrıdır ([yönetmelik](https://www.alomaliye.com/?p=51716)), avukatınıza danışın.
- Misafirin yazdığı kimlik bilgisi kendi sayfasında bile geri gösterilmez. Özel nitelikli veri (sağlık vb.) işlenmez.
- Online formda aydınlatma metni onayı zorunlu; izin zamanı kaydedilir. Misafirin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca işletme sahibi (`owner`) yapabilir; deneme bitse de yapabilir.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/misafir` (misafir aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `pansiyonplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `pansiyonplan` klasörünü seç. Proje adını `pansiyonplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://pansiyonplan.vercel.app`). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → tesisini oluştur (tür seç, örnek oda ve fiyatlar eklenir) → **Odalar ve fiyatlar**'da kendi fiyatlarını yaz → **Ayarlar**'da telefon, IBAN ve varış bilgisini gir → online rezervasyon bağlantısını telefonunda açıp oda ayırt → **Panel**'de kaporayı onayla → giriş günü **Giriş yap**, **KBS listesi**'nde bildirimi işaretle.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 549 ₺** (8 odaya kadar), **Pro 1.099 ₺** (25 odaya kadar), **Sınırsız 1.999 ₺** / ay, KDV hariç. Oda sınırı şimdilik uygulamada zorlanmaz.
- Ödeme alan tesisi şimdilik elle aktifleştir: Supabase **Table Editor → inns** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu; kaporanın da online alınması.

## Personel hesabı
Arayüzü henüz yok. Elle eklemek için: personel kendi e-postasıyla kaydolsun (tesis oluşturmadan), sonra Supabase SQL Editor'de
`insert into inn_users (inn_id, user_id, role) values ('<tesis id>', '<kullanıcı id>', 'staff');`
Personel rezervasyon, konaklayan, ödeme ve temizlik durumu girebilir; oda fiyatlarını ve ayarları değiştiremez, misafiri kalıcı silemez.

## Bilinen sınırlar
- Booking.com / Airbnb takvimleriyle otomatik eşitleme yok; oradan gelen rezervasyonu elle yazmazsan aynı oda iki kez satılabilir.
- KBS'ye otomatik bildirim yok (yukarıdaki not).
- Fatura ve konaklama vergisi beyannamesi hazırlamaz; ödeme listesi mali müşavirin için takip kaydıdır. Konaklama vergisi oranı 2027 sonuna kadar %1 ([haber](https://www.diken.com.tr/konaklama-vergisinde-yuzde-1-uygulamasi-uzatildi/)).
- Online rezervasyon tek odaya yapılır; birden çok oda isteyen tesisi arar. Online sayfada en fazla 30 gece.
- Online kapora ödemesi yok; havale / elden alınır, panelden işaretlenir.

## Geliştirme
```bash
cd pansiyonplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`inns` → `inn_users` (owner / staff) → `rooms`, `seasons` (fiyat dönemleri), `customers` (rezervasyonu yapan), `reservations` (oda kapatma da `kapali` durumuyla burada), `reservation_rooms` (rezervasyonun odaları; oda başına çakışma engeli burada), `guests` (konaklayan kişiler, KBS işaretleri), `charges` (ekstralar), `payments` (kapora / ödeme / iade). `reservation_totals` ve `customer_stats` görünümleri hesabı ve bakiyeyi hesaplar. `reservation_rooms` satırındaki tarih ve durum tetikleyiciyle rezervasyondan kopyalanır. Panel `save_reservation`, `check_out_reservation`, `room_quotes` ve `set_clean` ile çalışır. Giriş yapmamış misafir yalnızca `public_inn`, `public_rooms`, `request_booking`, `public_reservation`, `cancel_booking` ve `register_guest` fonksiyonlarını çağırabilir.
