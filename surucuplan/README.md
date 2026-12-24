# SürücüPlan

Sürücü kursları (MTSK) için kursiyer dosyası, direksiyon dersi takvimi, sınav tarihleri ve taksit takibi SaaS'ı. Her kurs kendi hesabıyla kaydolur; verisi diğer kurslardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Kursiyer dosyası**: evrak listesi (teslim alındı işareti), tamamlanan / kalan direksiyon dersi, sınav hakları, taksit ve borç tek kartta. 18 yaş altında veli muvafakatnamesi kendiliğinden istenir.
- **Direksiyon takvimi**: her usta öğretici ayrı sütun, saat saat. Aynı öğretici, araç veya kursiyer için çakışan ders veritabanı seviyesinde engellenir. Bir kursiyere günde en fazla 2 ders, 07:00-23:00 arası kuralı otomatik uygulanır. Her ders 50 dakikadır.
- **Toplu ders planı**: gün, saat ve toplam ders sayısını seç, tamamı takvime yerleşsin. Dolu günler atlanır ve hangileri olduğu söylenir.
- **Sınavlar**: teorik ve direksiyon sınavına kursiyerleri toplu yaz; geçti / kaldı / girmedi işaretle. Kullanılan hak sayılır (4 hak), son hakta uyarı çıkar. Direksiyon sınavını geçen kursiyer "mezun" olur. Son 90 günün başarı oranı görünür.
- **Peşinat ve taksit**: toplam ücret, peşinat ve taksit sayısından vadeler oluşur. Gecikenler listesi, ek borç (ör. sınav tekrar ücreti) ve ücretli ilave ders takibi.
- **Online ön kayıt sayfası** (`/k/kurs-adi-xxxx`): aday paketi seçip bilgilerini bırakır, panelde "Yeni ön kayıtlar" listesine düşer. Aynı telefondan 24 saatte en fazla 3 başvuru.
- **Kursiyerin kendi sayfası** (`/d/...`): derslerini, sınavlarını, eksik evrakını ve kalan ödemesini şifresiz, tahmin edilemez bir bağlantıdan görür. Bağlantı büro tarafından yenilenebilir.
- **WhatsApp**: ders, sınav, geciken taksit ve bilgi sayfası için hazır mesaj, tek tık (`wa.me`, API ücreti yok).
- **Araçlar**: muayene ve trafik sigortası bitişine 30 gün kala panelde uyarı.
- 14 gün ücretsiz deneme, süre dolunca salt okunur (veritabanı da yazmayı reddeder); ön kayıt ve kursiyer sayfaları kapanır.

**KVKK**
- Sürücü olur raporu (sağlık) ve adli sicil belgesi özel nitelikli kişisel veri içerir. Bu belgeler **uygulamaya yüklenmez, içerikleri girilmez**; yalnızca teslim alındığı tarih kaydedilir ve bunu usta öğretici göremez. T.C. kimlik numarası da istenmez.
- Roller: `owner` (kurs sahibi), `staff` (büro), `instructor` (usta öğretici). Usta öğretici taksitleri, ödemeleri, evrakı ve kursiyer bağlantısını göremez (RLS ile engelli); kursiyerin iletişim bilgisini ve dersleri görür.
- Kursiyer eklerken aydınlatma / WhatsApp izni kutusu; online formda onay zorunlu, zamanı kaydedilir.
- Kursiyerin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme (yalnızca kurs sahibi; deneme bitmiş olsa da çalışır). Silmeden önce mevzuat gereği saklamanız gereken kayıtları kontrol edin.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/kursiyer`, `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `surucuplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `surucuplan` klasörünü seç. Proje adını `surucuplan` yap, **Deploy** de. İlk derlemede veritabanı henüz olmadığı için site çalışmayabilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://surucuplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → kursunu oluştur (örnek paketler eklenir) → **Tanımlar**'da usta öğretici ve araçları gir → **Kursiyerler**'den bir kursiyer ekle, evrakı işaretle, taksit planını oluştur → "Toplu ders planla" ile dersleri yerleştir → **Ayarlar**'daki ön kayıt bağlantısını gizli pencerede dene.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 499 ₺**, **Pro 899 ₺**, **Kurum 1.699 ₺** / ay, KDV hariç. Fiyatlar `src/lib/plans.ts` dosyasında.
- Ödeme alan kursu şimdilik elle aktifleştir: Supabase **Table Editor → schools** satırında `plan` (`tek` / `pro` / `kurum`) ve `paid_until` alanlarını doldur. Plan sınırları (öğretici sayısı vb.) uygulamada otomatik denetlenmez.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Büro ve usta öğretici hesabı
Arayüzü henüz yok. Elle eklemek için: kişi kendi e-postasıyla kaydolsun (kurs oluşturmadan), sonra Supabase SQL Editor'de
`insert into school_users (school_id, user_id, role) values ('<kurs id>', '<kullanıcı id>', 'instructor');` (büro için `staff`).

## Mevzuat notu ve bilinen sınırlar
- Kurallar (B sınıfı 14, A2 12 ders; günde en fazla 2 ders; 50 dakika; 07:00-23:00; 4 sınav hakkı) Aralık 2026'da [MEB Özel MTSK Yönetmeliği](https://www.lexpera.com.tr/mevzuat/yonetmelikler/milli-egitim-bakanligi-ozel-motorlu-tasit-suruculeri-kursu-yonetmeligi) metninden alındı. Yönetmelik değişebilir: ders saatini paketten değiştirebilirsin, diğerleri kodda sabittir. Satıştan önce bir kurs müdürüyle doğrula.
- 4 hak bittikten sonraki ek hak / yeniden kayıt durumu ve 90 günlük süreler otomatik hesaplanmaz; yalnızca uyarı verilir.
- MEBBİS bağlantısı yoktur; resmi kayıtlar MEBBİS'e ayrıca girilir. Teorik sınıf dersi programı ve yoklaması bu sürümde yok.
- Örnek paket ücretleri yalnızca başlangıç değeridir.

## Geliştirme
```bash
cd surucuplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`schools` → `school_users` (rol) → `packages`, `vehicles`, `instructors`, `students` → `lessons` (öğretici / araç / kursiyer çakışma engeli), `exams`, `documents` (yalnızca teslim tarihi), `installments`, `payments`, `student_links` (bilgi sayfası bağlantısı). `student_summary` görünümü ders, sınav hakkı ve bakiyeyi hesaplar. `plan_lessons` toplu ders yerleştirir. Başka kursun kaydına bağlantı bileşik yabancı anahtarlarla engellenir. Giriş yapmamış kullanıcı yalnızca `public_school`, `request_registration` ve `public_student` fonksiyonlarını çağırabilir.
