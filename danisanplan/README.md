# DanışanPlan

Diyetisyen, psikolog, fizyoterapist ve diğer danışmanlar için danışan takip ve randevu SaaS'ı. Her uzman kendi hesabıyla kaydolur; verisi diğer ofislerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- Haftalık randevu takvimi, çakışan randevu engeli (veritabanı seviyesinde), geldi / gelmedi / iptal takibi
- **Online randevu sayfası** (`/r/ofis-adi-xxxx`): danışan hizmeti, günü ve boş saati seçer, açık rıza verip talep gönderir; uzman panelden onaylar
- **WhatsApp hatırlatma**: yarınki randevular için hazır mesajla tek tık (API ücreti yok, `wa.me` bağlantısı)
- Danışan kartı: seans notları, kilo / bel / yağ ölçümleri ve kilo grafiği, randevu geçmişi, borç / avans
- Hizmetler (süre + ücret), aylık ödeme raporu (kart / nakit / havale)
- Panel: bugünkü randevular, onay bekleyen talepler, aylık tahsilat, alacaklar, gelmeme oranı
- 14 gün ücretsiz deneme, süre dolunca salt okunur

**KVKK (sağlık verisi = özel nitelikli kişisel veri)**
- Danışan eklerken ve online talepte **açık rıza** zorunlu; rıza zamanı kaydedilir
- Seans notları ve ölçümler yalnızca `owner` / `expert` rolüne açık; `assistant` (sekreter) rolü göremez (RLS)
- Danışanın tüm verisini JSON olarak indirme (m.11) ve tek tuşla kalıcı silme
- Online randevu sayfası diğer danışanların adını göstermez, sadece dolu saatleri bilir; aynı telefondan 24 saatte en fazla 3 bekleyen talep
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/danisan` (danışan aydınlatma + açık rıza), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `danisanplan` klasöründedir. StüdyoPlan'dan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `danisanplan` klasörünü seç. Proje adını `danisanplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://danisanplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin.
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → ofisini oluştur (meslek seç, örnek hizmetler eklenir) → **Ayarlar**'daki online randevu bağlantısını gizli pencerede açıp kendine randevu talep et → **Panel**'de onayla.

## Abonelik ve ödeme
- Planlar: Tek uzman 399 ₺, Pro 699 ₺, Klinik 1.499 ₺ / ay (varsayım, test edilmeli).
- Ödeme alan ofisi şimdilik elle aktifleştir: Supabase **Table Editor → clinics** satırında `plan` (`tek` / `pro` / `klinik`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Asistan (sekreter) hesabı
Arayüzü henüz yok. Elle eklemek için: asistan kendi e-postasıyla kaydolsun (ofis oluşturmadan), sonra Supabase SQL Editor'de
`insert into clinic_users (clinic_id, user_id, role) values ('<ofis id>', '<kullanıcı id>', 'assistant');`

## Geliştirme
```bash
cd danisanplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`clinics` → `clinic_users` (owner / expert / assistant) → `services`, `clients`, `appointments`, `session_notes`, `measurements`, `payments`. Online randevu `public_clinic`, `public_busy`, `request_appointment` fonksiyonlarıyla çalışır (giriş yapmamış kullanıcı yalnızca bu üç fonksiyonu çağırabilir).
