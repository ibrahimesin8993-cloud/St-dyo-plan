# Snapbite

Fotoğrafını çektiğin yemeğin kalorisini ve makrolarını (protein, karbonhidrat, yağ) saniyeler içinde tahmin eden, tek bir ipucu veren mobil web uygulaması. Uygulamadaki tüm yazılar İngilizce.

**Teknoloji:** Next.js 15 · Supabase Auth (e-posta + şifre) · Vercel

## Durum
- **1. bölüm (ürün):** Today / History / Account sekmeleri, "Snap a meal", sonuç ekranı, hata durumları (tanınmayan foto, bağlantı yok). Öğünler telefonda saklanır.
- **2. bölüm (kayıt ve tanışma):** 3 adımlı tanışma (hedef, hareket, günlük kalori hedefi), kayıt / giriş, ilk 5 tarama ücretsiz, sonra Upgrade ekranı.
- **Tahmin şimdilik örnek:** `src/app/api/estimate/route.ts` gerçek yapay zekâ bağlanana kadar gerçekçi örnek sonuç döndürür. Çok karanlık / tek renk fotoğraflar "tanınmadı" sayılır.

## Yayına alma (Vercel)
1. [vercel.com/new](https://vercel.com/new) → bu depoyu seç.
2. **Root Directory** = `snapbite` → **Deploy**.

Supabase anahtarları yoksa uygulama **demo modunda** çalışır: hesaplar yalnızca o cihazda tutulur.

### Hesapların her cihazda çalışması için (Supabase)
1. Vercel'de Snapbite projesi → **Storage** → **Create Database** → **Supabase** (Frankfurt) → projeye bağla. Anahtarlar kendiliğinden eklenir.
2. Supabase → **Authentication → URL Configuration**: *Site URL* = Snapbite adresi.
3. Vercel'de **Redeploy**.

Tablo gerekmez: tanışma cevapları ve kullanılan tarama sayısı hesabın kendisinde (user metadata) saklanır.
