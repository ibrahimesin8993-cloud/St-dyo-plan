# KreşPlan

Anaokulu, kreş ve gündüz bakımevleri için çocuk-veli kartı, günlük yoklama, gün raporu, aidat ve veli duyurusu SaaS'ı. Her okul kendi hesabıyla kaydolur; verisi diğer okullardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Çocuk ve veli kartı**: sınıf, yaş, veliler, mesajların gideceği kişi, aidat ve son günler tek kartta. Bir çocuğa istediğin kadar veli / yakın eklenir.
- **Güvenli teslim**: her kişi için "çocuğu teslim alabilir" işareti. Yetkisi olmayan ya da listede olmayan birine teslim kaydı veritabanı seviyesinde reddedilir.
- **Yoklama**: sınıf sınıf, herkes "Geldi" seçili başlar; öğretmen yalnızca gelmeyeni değiştirir. Geliş saati kendiliğinden yazılır. Gelmeyenin velisine tek tıkla WhatsApp. İleri tarihe yalnızca "izinli" yazılabilir.
- **Gün raporu**: yemek, uyku süresi, etkinlik notu, çıkış saati ve teslim alan kişi. Veli kendi sayfasında görür, istenirse WhatsApp özeti gönderilir.
- **Duyurular**: tüm okula ya da tek sınıfa. Veli "Okudum" der, okul kimin okuduğunu görür ve okumayana tek tıkla gönderir. WhatsApp grubuna yapıştırmak için hazır metin.
- **Aidat**: ayın aidatlarını tek düğmeyle oluşturma (tekrar basmak çift kayıt yapmaz), çocuğa özel ücret (kardeş indirimi), ek ücret (servis, gezi), kısmi ödeme, gecikenler listesi ve hatırlatma.
- **Online ön kayıt sayfası** (`/k/okul-adi-xxxx`): veli sınıfı seçip bilgilerini bırakır. Sınıf doluysa sıraya yazılır. Aynı telefondan 24 saatte en fazla 3 başvuru.
- **Velinin sayfası** (`/v/...`): bugünün özeti, duyurular, kalan aidat ve son iki hafta. Şifresiz, tahmin edilemez bağlantı; okul yenileyebilir.
- **Kontenjan**: dolu sınıfa çocuk eklenemez. Panelde yaklaşan doğum günleri.
- 14 gün ücretsiz deneme, süre dolunca salt okunur (veritabanı da yazmayı reddeder); ön kayıt ve veli sayfaları kapanır.

**KVKK**
- **Sağlık verisi (alerji, düzenli ilaç, acil durum notu) özel nitelikli kişisel veridir.** Kreşin çocuğu güvenle doyurabilmesi için gereklidir; bu yüzden isteğe bağlıdır, velinin **ayrı açık rızası** işaretlenmeden kaydedilemez, ayrı tabloda durur ve yalnızca kurucu/müdür (`owner`) ile çocuğun öğretmeni (`teacher`) görür. Büro (`staff`) göremez. Rıza geri alınınca kayıt silinir. Online formda ve veli sayfasında hiç yer almaz.
- Roller: `owner` (okul sahibi / müdür), `staff` (büro), `teacher` (öğretmen). Öğretmen aidat, ödeme ve veli sayfası bağlantılarını göremez; bir sınıfa atanmışsa yalnızca o sınıfın çocuklarını görür (hepsi RLS ile engelli).
- Veli aydınlatma + WhatsApp izni ve **ayrı fotoğraf/video izni** zamanıyla kaydedilir. Uygulamaya fotoğraf yüklenmez, T.C. kimlik numarası istenmez.
- Çocuğun tüm verisini JSON olarak indirme (m.11; sağlık bölümü yalnızca okul sahibinin indirdiği dosyada) ve kalıcı silme (yalnızca okul sahibi; deneme bitmiş olsa da çalışır). Silmeden önce mevzuat gereği saklamanız gereken kayıtları kontrol edin.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/veli`, `/yasal/sozlesme`, `/yasal/iade`. **Çocuk ve sağlık verisi işlendiği için yayından önce mutlaka bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `kresplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `kresplan` klasörünü seç. Proje adını `kresplan` yap, **Deploy** de. İlk derlemede veritabanı henüz olmadığı için site çalışmayabilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://kresplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → okulunu oluştur (örnek sınıflar eklenir) → **Çocuklar**'dan bir çocuk ekle → kartında teslim alabilecek ikinci kişiyi gir → **Yoklama**'yı kaydet, "Rapor / teslim" ile günü tamamla → **Aidat**'ta ayın aidatlarını oluştur → bir duyuru yaz → çocuğun kartından "Velinin sayfası"nı gizli pencerede aç.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 599 ₺**, **Pro 1.199 ₺**, **Kurum 2.199 ₺** / ay, KDV hariç. Fiyatlar `src/lib/plans.ts` dosyasında.
- Ödeme alan okulu şimdilik elle aktifleştir: Supabase **Table Editor → schools** satırında `plan` (`tek` / `pro` / `kurum`) ve `paid_until` alanlarını doldur. Plan sınırları (çocuk sayısı vb.) uygulamada otomatik denetlenmez.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Büro ve öğretmen hesabı
Arayüzü henüz yok. Elle eklemek için: kişi kendi e-postasıyla kaydolsun (okul oluşturmadan), sonra Supabase SQL Editor'de
`insert into school_users (school_id, user_id, role, class_id) values ('<okul id>', '<kullanıcı id>', 'teacher', '<sınıf id>');`
Büro için rol `staff`, sınıf `null`. Öğretmende sınıf `null` bırakılırsa (joker öğretmen) tüm çocukları ve sağlık bilgilerini görür.

## Mevzuat notu ve bilinen sınırlar
- Örnek sınıfların kontenjanları (0-24 ay: 10, 25-66 ay: 20) Aralık 2026'da [Özel Kreş ve Gündüz Bakımevleri Yönetmeliği](https://www.lexpera.com.tr/mevzuat/yonetmelikler/ozel-kres-ve-gunduz-bakimevleri-ile-ozel-cocuk-kuluplerinin-kurulus-ve-isleyis-esaslari-hakkinda) m.42'den alındı; değiştirilebilir. MEB'e bağlı anaokullarının kuralları farklı olabilir. Satıştan önce bir kreş müdürüyle doğrula.
- Kütük defteri, ilaç defteri, çocuk dosyası ve resmi bildirimlerin yerine geçmez. İlaç verme saati takibi yoktur.
- Uzun devamsızlıkta ücret iadesi ve ay ortasında başlayan çocuk için gün hesabı otomatik yapılmaz: o ay için aidatı oluşturmadan önce çocuğun aylık ücretini geçici olarak düşür, sonra geri al.
- WhatsApp mesajları tek tek, elle gönderilir (`wa.me`, API ücreti yok); toplu otomatik gönderim yoktur.
- Örnek sınıf ücretleri yalnızca başlangıç değeridir.

## Geliştirme
```bash
cd kresplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`schools` → `classes`, `school_users` (rol + sınıf) → `children` → `guardians` (teslim yetkisi), `child_health` (yalnızca rızayla), `attendance` (yoklama + gün raporu), `announcements` → `announcement_reads`, `fee_plans` (çocuğa özel ücret), `dues`, `payments`, `child_links` (veli sayfası bağlantısı). `child_summary` görünümü mesaj alan veliyi ve bakiyeyi hesaplar. `generate_dues` ayın aidatlarını oluşturur. Başka okulun kaydına bağlantı bileşik yabancı anahtarlarla engellenir. Giriş yapmamış kullanıcı yalnızca `public_school`, `request_registration`, `public_child` ve `ack_announcement` fonksiyonlarını çağırabilir.
