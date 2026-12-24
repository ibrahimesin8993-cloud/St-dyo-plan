# StüdyoPlan

> **[KuaförPlan](kuaforplan/README.md)**: kuaför ve berberler için personel bazlı randevu, online randevu, prim ve sadakat takibi. Kodu `kuaforplan/` klasöründe.
>
> **[GüzellikPlan](guzellikplan/README.md)**: güzellik merkezi, lazer epilasyon ve cilt bakım salonları için oda / cihaz takvimi, seans paketleri ve online randevu. Kodu `guzellikplan/` klasöründe.
>
> **[VetPlan](vetplan/README.md)**: veteriner klinikleri ve pet kuaförler için hayvan kartı, aşı takvimi ve hatırlatma, muayene notu. Kodu `vetplan/` klasöründe.
>
> **[ServisPlan](servisplan/README.md)**: oto servis, lastikçi ve oto yıkamalar için plaka ile araç kartı, iş emri (parça + işçilik), teklif onayı ve bakım hatırlatma. Kodu `servisplan/` klasöründe.
>
> **[SahaPlan](sahaplan/README.md)**: halı saha, tenis ve padel kortları için saatlik saha rezervasyonu, abonman takımlar ve kapora takibi. Kodu `sahaplan/` klasöründe.
>
> **[SürücüPlan](surucuplan/README.md)**: sürücü kursları için kursiyer dosyası, direksiyon dersi takvimi, sınav ve taksit takibi. Kodu `surucuplan/` klasöründe.
>
> **[KreşPlan](kresplan/README.md)**: anaokulu, kreş ve gündüz bakımevleri için çocuk-veli kartı, yoklama, aidat ve duyuru takibi. Kodu `kresplan/` klasöründe.
>
> **[EmlakPlan](emlakplan/README.md)**: emlak ofisleri için portföy, müşteri talebi, eşleştirme ve gösterim takibi. Kodu `emlakplan/` klasöründe.
>
> **[KursPlan](kursplan/README.md)**: kurs ve etüt merkezleri, özel ders için öğrenci, yoklama ve taksit takibi. Kodu `kursplan/` klasöründe.
>
> Bu depoda ikinci bir ürün de var: **[DanışanPlan](danisanplan/README.md)** (diyetisyen, psikolog, fizyoterapist için danışan takip ve randevu). Kodu `danisanplan/` klasöründe.

Pilates, yoga ve butik fitness stüdyoları için SaaS: üyeler, ders paketleri, haftalık program, rezervasyon ve bekleme listesi, ödeme ve borç takibi. Her stüdyo kendi hesabıyla kaydolur, verisi diğer stüdyolardan ayrı tutulur (Supabase Row Level Security).

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Veritabanı şeması ilk yayında **otomatik kurulur** (`scripts/migrate.mjs`), SQL kopyalamaya gerek yok.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu (**St-dyo-plan**) seç, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** sekmesi → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve projeye bağla. Bu adım Supabase hesabını ve tüm anahtarları (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden ekler.
3. **Settings → Environment Variables** bölümüne iki değer daha ekle:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://st-dyo-plan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments** sekmesinde son yayının yanındaki **⋯ → Redeploy** de. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin.
5. Vercel Storage sayfasındaki **Open in Supabase** ile Supabase'e geç → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`. Kaydet.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → stüdyonu oluştur. İkinci bir e-postayla ikinci stüdyo aç ve birinci stüdyonun verilerini göremediğini kontrol et.

### Supabase'i ayrı kurmak istersen
supabase.com'da proje aç, `supabase/migrations/0001_init.sql` dosyasını **SQL Editor**'de çalıştır, **Project Settings → API**'deki URL ve anon anahtarını Vercel'e `NEXT_PUBLIC_SUPABASE_URL` ve `NEXT_PUBLIC_SUPABASE_ANON_KEY` olarak ekle, sonra 3–5. adımları uygula.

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
