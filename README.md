# StüdyoPlan

Pilates, yoga ve butik fitness stüdyoları için SaaS: üyeler, ders paketleri, haftalık program, rezervasyon ve bekleme listesi, ödeme ve borç takibi. Her stüdyo kendi hesabıyla kaydolur, verisi diğer stüdyolardan ayrı tutulur (Supabase Row Level Security).

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 20 dakika)

### 1. Supabase (veritabanı ve giriş)
1. [supabase.com](https://supabase.com) adresinde ücretsiz hesap aç, **New project** de. Bölge olarak **Central EU (Frankfurt)** seç, veritabanı şifresini bir yere kaydet.
2. Sol menüden **SQL Editor** → **New query**. Bu depodaki `supabase/migrations/0001_init.sql` dosyasının tamamını yapıştır ve **Run** de. "Success" görmelisin.
3. **Project Settings → API** sayfasından `Project URL` ve `anon public` anahtarını kopyala.
4. **Authentication → URL Configuration**: *Site URL* alanına Vercel adresini yaz (3. adımdan sonra), *Redirect URLs* alanına `https://SENIN-ADRESIN/auth/callback` ekle.

### 2. Vercel (barındırma)
1. [vercel.com](https://vercel.com) adresine GitHub hesabınla gir, **Add New → Project** de ve bu depoyu seç.
2. **Environment Variables** bölümüne şunları ekle:
   - `NEXT_PUBLIC_SUPABASE_URL` = Supabase Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon public anahtarı
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://studyoplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
3. **Deploy** de. Birkaç dakika sonra site yayında.

### 3. Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → stüdyonu oluştur. İkinci bir e-postayla ikinci stüdyo aç ve birinci stüdyonun verilerini göremediğini kontrol et.

## Abonelik ve ödeme
- Yeni stüdyolar 14 gün deneme ile başlar (`studios.trial_ends_at`). Süre dolunca uygulama salt okunur olur.
- Ödeme alan stüdyoyu şimdilik elle aktifleştir: Supabase **Table Editor → studios** satırında `plan` (`baslangic` / `studyo` / `sube`) ve `paid_until` (ör. bir ay sonrası) alanlarını doldur.
- Sonraki adım: iyzico üye işyeri onayı gelince iyzico Abonelik API'si ile otomatik ödeme (webhook `paid_until` alanını günceller).

## Yasal sayfalar
`src/app/yasal/[sayfa]/page.tsx` içindeki KVKK, mesafeli satış ve iade metinleri **şablondur**. Köşeli parantezli alanları şirket bilgilerinle doldur ve bir avukata/mali müşavire kontrol ettir.

## Geliştirme
```bash
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`studios` → `studio_users` (sahip/eğitmen) → `members`, `plans`, `memberships`, `classes`, `bookings`, `payments`. Rezervasyon ve iptal mantığı veritabanında `book_class` ve `cancel_booking` fonksiyonlarındadır (kontenjan, kalan ders hakkı, bekleme listesinden otomatik alma).
