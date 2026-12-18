# GüzellikPlan

Güzellik merkezi, lazer epilasyon ve cilt bakım salonları için randevu, seans paketi ve müşteri takip SaaS'ı. Her merkez kendi hesabıyla kaydolur; verisi diğer merkezlerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Oda / cihaz takvimi**: her hizmet bir odaya veya cihaza bağlıdır (ör. "Lazer cihazı 1", "Bakım odası"). Aynı oda / cihaza aynı saate iki randevu verilmez (veritabanı seviyesinde engel); farklı odalarda aynı anda randevu olabilir. Takvim odaya göre süzülebilir.
- **Seans paketleri**: 8 seans lazer, 4 seans cilt bakımı gibi paketler satılır. Hizmette önerilen paket (seans sayısı + fiyat) tanımlanır, müşteri kartında tek tıkla satılır. Randevu paketten düşülür; müşteri "geldi" işaretlenince 1 seans kullanılmış sayılır. Kalan / planlı / yapılan seanslar kartta görünür.
- **Öncesi / sonrası notları**: bölge, cihaz ayarı (J/cm², ms), uygulama öncesi ve sonrası gözlem. Ayrıca müşterinin **cilt profili** (Fitzpatrick cilt tipi, alerji, ilaç, hassasiyet).
- **Online randevu sayfası** (`/r/merkez-adi-xxxx`): müşteri hizmeti (paket fiyatıyla birlikte), günü ve o hizmetin odasındaki boş saati seçer, açık rıza verip talep gönderir; merkez panelden onaylar.
- **WhatsApp hatırlatma** (`wa.me`, API ücreti yok): yarınki randevular için hazır mesaj, paket seansıysa "paketinizin 3/8. seansı" diye yazar. Paketi bitmek üzere olan müşterilere tek tıkla **yenileme teklifi**.
- Panel: bugünkü randevular (oda adıyla), onay bekleyen talepler, devam eden paketler, aylık tahsilat, alacaklar, gelmeme oranı.
- Ödeme ve borç: paket fiyatı satıldığı anda borca yazılır, paket seansı ayrıca ücretlenmez; ödemeler pakete bağlanabilir (taksit gibi). Aylık ödeme raporu (kart / nakit / havale).
- 14 gün ücretsiz deneme, süre dolunca salt okunur ve online randevu sayfası kapanır.

**KVKK**
- Cilt tipi, alerji / ilaç bilgisi ve uygulama notları **özel nitelikli kişisel veri** (sağlık) sayılabilir. Bu yüzden:
  - Müşteri eklerken ve online talepte **açık rıza** zorunlu; rıza zamanı kaydedilir.
  - Cilt profili ve uygulama notları yalnızca `owner` / `expert` (uzman, estetisyen) rolüne açık; `assistant` (resepsiyon) rolü göremez ve yazamaz (RLS ile veritabanında).
  - Uygulama **fotoğraf saklamaz**. Öncesi / sonrası fotoğraf çekilecekse müşteriden ayrıca yazılı rıza alınmalı.
- Müşterinin tüm verisini JSON olarak indirme (m.11) ve tek tuşla kalıcı silme (paket, randevu, ödeme, not dahil).
- Online randevu sayfası diğer müşterilerin adını göstermez, sadece seçilen hizmetin odasındaki dolu saatleri bilir; aynı telefondan 24 saatte en fazla 3 bekleyen talep.
- Bir merkez, başka merkezin müşterisine, odasına veya paketine bağlı kayıt açamaz (veritabanı tetikleyicisi).
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri` (müşteri aydınlatma + açık rıza), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `guzellikplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `guzellikplan` klasörünü seç. Proje adını `guzellikplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://guzellikplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasının içeriğini Supabase **SQL Editor**'e yapıştırıp **Run** de.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → merkezini oluştur (tür seç, odaları / cihazları yaz, örnek hizmet ve paketler eklenir) → **Müşteriler**'den bir müşteri ekle ve **Paket sat** → **Takvim**'de paketten randevu ver → **Ayarlar**'daki online randevu bağlantısını gizli pencerede açıp kendine randevu talep et → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Tek oda 349 ₺**, **Pro 699 ₺**, **Merkez 1.299 ₺** / ay, KDV hariç. Oda sayısı sınırı şimdilik uygulamada zorlanmıyor; plan seçimine göre elle takip edilir.
- Ödeme alan merkezi şimdilik elle aktifleştir: Supabase **Table Editor → centers** satırında `plan` (`tek` / `pro` / `merkez`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Uzman veya resepsiyon hesabı
Arayüzü henüz yok. Elle eklemek için: çalışan kendi e-postasıyla kaydolsun (merkez oluşturmadan), sonra Supabase SQL Editor'de
`insert into center_users (center_id, user_id, role) values ('<merkez id>', '<kullanıcı id>', 'assistant');`
(`assistant` = resepsiyon, cilt profili ve notları göremez; `expert` = uzman / estetisyen, görür.)

## Geliştirme
```bash
cd guzellikplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`centers` → `center_users` (owner / expert / assistant) → `rooms` (oda / cihaz), `services` (oda + önerilen paket), `customers`, `packages`, `appointments` (oda bazlı çakışma engeli, isteğe bağlı paket), `skin_profiles` ve `treatment_notes` (yalnızca uzman), `payments`. Online randevu `public_center`, `public_busy`, `request_appointment` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu üç fonksiyonu çağırabilir).
