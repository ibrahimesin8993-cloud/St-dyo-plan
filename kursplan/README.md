# KursPlan

Kurs merkezleri, etüt merkezleri, dil / müzik / sanat kursları ve özel ders veren öğretmenler için öğrenci, yoklama ve taksit takip SaaS'ı. Her kurum kendi hesabıyla kaydolur; verisi diğer kurumlardan ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Sınıf / grup**: ders, öğretmen, gün-saat, kontenjan, aylık ücret. Birebir özel ders için kontenjan 1. Haftalık ders programı ekranı ve doluluk çubuğu
- **Öğrenci-veli kartı**: öğrenci, sınıf, okul, veli adı ve telefonu, gruplar, devam durumu, taksitler, ödemeler
- **Yoklama**: grup sayfasında tek tıkla geldi / geç geldi / izinli / gelmedi; aynı ekranda işlenen konu ve ödev (ders defteri); geçmiş tarihler için de yoklama
- **Aylık taksit**: öğrenciye 1-24 taksitlik plan (ör. Eylül'den başlayan 9 taksit, her ayın 5'i). Ödemeler en eski taksitten başlayarak düşülür; gecikmiş, kısmen ödenmiş ve ödenmiş taksitler ayrı görünür
- **Veliye WhatsApp** (`wa.me`, API ücreti yok): devamsızlık bildirimi, geç kaldı bildirimi, işlenen konu ve ödev, geciken ödeme hatırlatması, ön kayıt onayı
- **Online ön kayıt sayfası** (`/k/kurum-adi-xxxx`): veli açık grupları, gün-saati, ücreti ve kalan kontenjanı görür, ön kayıt bırakır; kurum panelden onaylar. Kontenjan veritabanı seviyesinde korunur (dolu gruba kayıt yapılamaz)
- Panel: aktif öğrenci, bugünkü dersler ve yoklama durumu, bekleyen ön kayıtlar, bugün gelmeyenler, gecikmiş ödemeler, 30 günlük devamsızlık oranı
- Ödemeler: aylık tahsilat (nakit / kart / havale) ve o ayın taksitleri
- 14 gün ücretsiz deneme, süre dolunca salt okunur

**KVKK (öğrencilerin çoğu çocuk)**
- Sağlık bilgisi gibi **özel nitelikli veri tutulmaz**; bu yüzden uzman rolü gibi ek kısıt gerekmez. İdari not alanına sağlık bilgisi yazılmaması uyarısı yasal metinlerde var
- Öğrenci eklerken ve online ön kayıtta **veli onayı** zorunlu; onay zamanı kaydedilir
- Öğrencinin tüm verisini JSON olarak indirme (m.11) ve tek tuşla kalıcı silme. Silme, deneme süresi dolmuş olsa da yapılabilir
- Ön kayıt sayfası diğer öğrencilerin adını göstermez, sadece kalan yer sayısını gösterir; aynı telefondan 24 saatte en fazla 3 bekleyen talep
- Kurumlar arası ayrım: her tablo RLS ile korunur, ayrıca öğrenci-grup-ödeme bağlantıları bileşik yabancı anahtarla aynı kuruma zorlanır
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/veli` (veli ve öğrenci aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `kursplan` klasöründedir. StüdyoPlan ve DanışanPlan'dan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır. Veritabanı şeması ilk yayında otomatik kurulur (`scripts/migrate.mjs`).

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `kursplan` klasörünü seç. Proje adını `kursplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://kursplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin.
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → kurumunu oluştur (tür seç, örnek gruplar eklenir) → **Öğrenciler**'den bir öğrenci ekle ve gruba yaz → grup sayfasında **yoklama al** → öğrenci kartında **taksit planı** oluştur → **Ayarlar**'daki ön kayıt bağlantısını gizli pencerede açıp kendine ön kayıt bırak → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar (varsayım, piyasada test edilmeli): **Özel ders 249 ₺**, **Kurs 599 ₺**, **Kurum 1.199 ₺** / ay, KDV hariç. Kurs merkezleri öğrenci başına tahminen aylık 2.000-4.000 ₺ aldığı için (doğrulanmadı) tek bir öğrencinin ücreti yazılımın yıllık bedelini karşılıyor; satış konuşmasında bu kullanılabilir.
- Ödeme alan kurumu şimdilik elle aktifleştir: Supabase **Table Editor → centers** satırında `plan` (`tek` / `pro` / `kurum`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Öğretmen veya sekreter hesabı
Arayüzü henüz yok. Elle eklemek için: kişi kendi e-postasıyla kaydolsun (kurum oluşturmadan), sonra Supabase SQL Editor'de
`insert into center_users (center_id, user_id, role) values ('<kurum id>', '<kullanıcı id>', 'teacher');`
(`teacher` ya da `assistant`). Ayarları yalnızca hesap sahibi değiştirebilir.

## Geliştirme
```bash
cd kursplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`centers` → `center_users` (owner / teacher / assistant) → `groups`, `students`, `enrollments` (öğrenci ↔ grup, öğrenciye özel aylık ücret, kontenjan tetikleyicisi), `attendance` (yoklama), `lesson_logs` (konu / ödev), `installments` (taksit), `payments`. Online ön kayıt `public_center` ve `request_enrollment` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu iki fonksiyonu çağırabilir).
