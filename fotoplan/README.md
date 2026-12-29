# FotoPlan

Fotoğraf stüdyoları ve düğün fotoğrafçıları için çekim takvimi, paket ve kapora, fotoğraf seçimi ve teslim takibi SaaS'ı. Her stüdyo kendi hesabıyla kaydolur; verisi diğer stüdyolardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Çekim takvimi**: aylık görünüm, kişiye ya da salona göre süzme. Aynı kişi ya da aynı salon aynı saatte iki çekime yazılamaz (veritabanı seviyesinde engellenir), araya yol ve hazırlık payı konur. İzinler ve kapalı günler hesaba katılır. Ekibi eksik çekim Panel'de çıkar.
- **Paketler**: fiyat, kapora, süre, kaç kişi gideceği, seçilecek fotoğraf sayısı, teslim günü, albüm gideri ve ekibin çekim listesi. Yeni çekimde hepsi kendiliğinden dolar; sonradan değişen fiyat yazılmış çekimi etkilemez.
- **Kapora ve opsiyon**: kapora gelmeden gün opsiyonlu tutulur. Kapora yazılınca çekim kesinleşir, süresinde gelmezse gün kendiliğinden boşalır ve Panel'de görünür. Ödeme yapılmış bir talep kendiliğinden düşmez.
- **Online gün alma** (`/r/studyo-adi-xxxx`): müşteri paketi seçer, boş günü ve saati görür, günü tutar. Kaç saat tutulacağını sen belirlersin.
- **Müşterinin sayfası** (`/d/...`): paket, tutar, ödeme bilgisi, sözleşme onayı, fotoğraf seçimi, teslim adımları, paylaşım izni, 1–5 yıldız puan. Şifre yok, bağlantı WhatsApp'tan gider.
- **Fotoğraf seçimi**: galeri bağlantını (Drive, WeTransfer, kendi siten) eklersin, müşteri beğendiği numaraları yazar. Hakkını aşarsa ek ücreti göndermeden önce görür ve kabul eder; tutar hesaba eklenir. Teslim süresi seçimle başlar.
- **Teslim panosu**: ayıklanacak, müşteri seçiyor, düzenleniyor, albüm ve baskıda, teslime hazır. Teslim tarihi geçen iş kırmızı olur.
- **Ekip telefon sayfası** (`/e/...`): şifre yok. Bugünün ve sıradaki 30 günün çekimleri, yol tarifi, not, çekim listesi, "Çekim bitti". Tutarları görmez.
- **Tahsilat ve kâr**: kapora, ödeme, iade; müşteri borcu; ekip ücretleri ve "Ödedim"; çekim başına gider ve sana kalan (müşteri ve ekip görmez).
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder), online sayfa, sözleşme onayı, seçim ve ekip işlemleri kapanır.

**KVKK**
- Müşterinin ve eşinin adı, telefonu, e-postası, çekim yeri ve zamanı, seçimi, sözleşme onayı ve ödeme kayıtları tutulur. Özel nitelikli veri (sağlık vb.) istenmez; formlarda yazılmaması için uyarı vardır.
- **Fotoğraf dosyaları FotoPlan'da durmaz**, yalnızca bağlantısı durur. Dosyalar kendi Drive ya da galeri hesabındadır; silme talebinde onları ayrıca sen silersin. Galeri bağlantısını yalnızca bağlantıyı bilenlerin açabileceği şekilde ayarla.
- **Paylaşım izni ayrı sorulur.** Fotoğrafı Instagram'da, sitede ya da vitrinde kullanmak için müşteri kendi sayfasında ayrıca izin verir, istediği zaman geri alır (deneme bitse de). Cevap yoksa "paylaşma" sayılır; ekip sayfasında da yazar. İzinsiz paylaşımın hapis cezasına vardığı örnekler vardır ([haber](https://www.ntv.com.tr/turkiye/dugun-fotograflarini-paylasti-hapis-cezasi-aldi-1697289)). Karedeki diğer kişilerin ve çocukların izni ayrıca gerekir.
- Müşterinin telefonu ekip sayfasında yalnızca çekimden bir gün önce ve çekim günü görünür. Ekipten biri ayrılırsa **Ekip ve salon → Bağlantıyı yenile** de; eskisi açılmaz olur.
- Müşteri sayfasında telefon ve ekibe yazılan not yoktur. Bağlantı, teslimden 180 gün sonra kapanır. Bu sayfalar arama motorlarına kapalıdır.
- Online formda aydınlatma metni onayı zorunludur; izin zamanı kaydedilir.
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme. Kalıcı silmeyi yalnızca stüdyo sahibi (`owner`) yapabilir; deneme bitse de yapabilir. Fatura kayıtlarını saklama yükümlülüğün olabilir, silmeden önce mali müşavirine sor.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `fotoplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `fotoplan` klasörünü seç. Proje adını `fotoplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://fotoplan.vercel.app`; ad doluysa Vercel başka bir adres verir). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → stüdyonu oluştur (örnek paketler ve sözleşme eklenir) → **Ayarlar**'da sözleşmedeki köşeli parantezleri doldur → **Çekim ekle** ile bugüne, kendi numarana bir çekim yaz → müşteri sayfasını telefonunda aç, sözleşmeyi onayla → **Ekip ve salon**'daki bağlantıyı aç, "Çekim bitti" de → çekime bir galeri bağlantısı ekleyip **Seçime aç** → müşteri sayfasından fotoğraf numaralarını gönder → **Teslim panosu**'nda ilerlet.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 349 ₺** (2 kişilik ekibe kadar), **Pro 699 ₺** (8 kişiye kadar), **Sınırsız 1.299 ₺** / ay, KDV hariç. Kişi sınırı ve plana göre özellik farkı şimdilik uygulamada zorlanmaz.
- Ödeme alan stüdyoyu şimdilik elle aktifleştir: Supabase **Table Editor → studios** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Çalışan hesabı
Arayüzü henüz yok; ekip için telefon sayfası yeterlidir. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (stüdyo oluşturmadan), sonra Supabase SQL Editor'de
`insert into studio_users (studio_id, user_id, role) values ('<stüdyo id>', '<kullanıcı id>', 'staff');`
Çalışan çekim, müşteri, izin ve ödeme girebilir (giderleri de görür); ekibi, paketleri ve ayarları değiştiremez, müşteriyi kalıcı silemez.

## Bilinen sınırlar
- Örnek paket fiyatları varsayımdır. Örnek sözleşme bir avukata kontrol ettirilmeli; köşeli parantezler doldurulana kadar Panel'de uyarı çıkar.
- Bağlantıdan verilen onay kayıt altına alınır (ad, zaman, tutar, metin) ama **elektronik imza değildir**.
- Müşteri fotoğrafı uygulamanın içinde görmez; galeri bağlantısını açar, numaraları yazar. Fotoğraf yükleme ve filigran yok.
- WhatsApp mesajları kendiliğinden gitmez; hazır metinle WhatsApp açılır, sen gönderirsin.
- Çok günlük çekim için her gün ayrı kayıt açılır (bir çekim en fazla 24 saat).
- Online ödeme ve e-Fatura yok; kapora havale, nakit ya da kendi POS cihazınla alınır, panele elle yazılır.

## Geliştirme
```bash
cd fotoplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`studios` → `studio_users` (owner / staff) → `resources` (kişi ya da salon, `token` = telefon sayfası), `leaves`, `packages`, `customers`, `shoots` (durum: talep / planli / cekildi / iptal; teslim aşaması `stage`; `token` = müşteri sayfası), `shoot_items` (ek hizmet ve ek fotoğraf), `shoot_crew` (kişi ve salon başına çakışma engeli, ekip ücreti), `payments`. Görünümler: `shoot_totals`, `customer_stats`. Ekip `save_crew` ile yazılır, süresi geçen opsiyonları `expire_holds` düşürür. Giriş yapmamış müşteri yalnızca `public_studio`, `public_slots`, `request_shoot`, `public_shoot`, `agree_shoot`, `cancel_shoot`, `send_selection`, `set_share`, `rate_shoot`; ekip yalnızca `crew_day`, `crew_check`, `crew_done` fonksiyonlarını çağırabilir.
