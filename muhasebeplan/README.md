# BüroPlan

Mali müşavir ve avukat büroları için müvekkil kartı, beyanname ve duruşma takvimi, evrak listesi ve aylık ücret takibi SaaS'ı. Her büro kendi hesabıyla kaydolur; verisi diğer bürolardan ayrı tutulur (Supabase Row Level Security). Kurulumda büro türü seçilir (mali müşavir, avukat, ikisi birden); gereksiz menüler gizlenir.

**Özellikler**
- **Müvekkil kartı**: yetkili kişi, vergi numarası, verdiği beyannameler, her ay istenen evrak, aylık ücret, bakiye, dosyalar ve görüşmeler tek sayfada.
- **Beyannameler**: KDV, muhtasar, geçici vergi, yıllık beyannameler ve e-Defter beratı her müvekkil için kendiliğinden açılır. Son gün hafta sonuna ya da resmî tatile gelirse ilk iş gününe kayar. Hazır, verildi, çıkan tutar ve "müvekkile bildirildi" takibi vardır. GİB süreyi uzatırsa tarih tek seferde değişir.
- **Evrak listesi**: müvekkil kendi sayfasında (`/d/...`) gönderdiklerini işaretler, eksikler için hazır WhatsApp mesajı açılır.
- **Dosyalar ve süreler**: tebliğ tarihi ve süreyi yazınca son gün hesaplanır. E-tebligatta 5 gün, adli tatil ve resmî tatiller hesaba katılır; nasıl bulunduğu yanında yazar.
- **Duruşmalar**: aynı kişinin birbirine yakın duruşmalarında uyarı çıkar. Geçen duruşmanın sonucu ve yeni günü tek formda yazılır.
- **Menfaat çatışması uyarısı**: karşı tarafın adı müvekkil listesinde, yeni müvekkilin adı karşı taraflarda aranır. Ad benzerliğine bakar, kesin sonuç değildir.
- **Aylık ücret**: her ay KDV ve stopajıyla hesaba yazılır. Geciken alacak, ödeme, iade, masraf, makbuz numarası ve toplu zam (önce önizleme) vardır.
- **Online görüşme talebi** (`/r/buro-adi-xxxx`): kişi konu, gün ve saat seçer; sen onaylayınca kesinleşir. Tek tuşla müvekkile çevrilir.
- **Ekip**: tek kullanımlık davet bağlantısı; büro sahibi, avukat / mali müşavir ve çalışan yetkileri.
- 14 gün ücretsiz deneme; süre dolunca salt okunur (veritabanı da yazmayı reddeder), online görüşme ve müvekkilin evrak işaretlemesi kapanır.

**KVKK ve meslek sırrı**
- **Ceza dosyaları her zaman gizlidir.** Ceza mahkûmiyeti ve güvenlik tedbirleri özel nitelikli veridir (KVKK m.6). Bu dosyaları, istediğin başka dosyaları ve bütün dosya notlarını yalnızca büro sahibi ile avukat / mali müşavir görür; çalışan veritabanından da okuyamaz.
- Müvekkil kartına ve görüşme formuna sağlık ya da ceza bilgisi yazılmaması için uyarı vardır. Online formda olayın ayrıntısı sorulmaz.
- Müvekkilin sayfasında vergi numarası, telefon, dosya adı, karşı taraf ve gizli dosyalar görünmez. Bağlantı istenince yenilenir ya da kapatılır; arama motorlarına kapalıdır.
- GİB, UYAP ve SGK şifreleri istenmez. Bunları notlara da yazma.
- Müvekkilin tüm verisini JSON olarak indirme (m.11) ve kalıcı silme vardır. Kalıcı silmeyi yalnızca büro sahibi yapar. Vergi ve meslek mevzuatındaki saklama süreleri bitmeden silme.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/muvekkil` (müvekkil aydınlatma metni), `/yasal/sozlesme`, `/yasal/iade`. **Yayından önce bir KVKK avukatına kontrol ettirin.** Supabase bölgesi olarak Frankfurt seçin.
- **Reklam yasağı**: avukatların ve mali müşavirlerin reklam yapması yasaktır. Online sayfa bu yüzden sadedir; fiyat, övgü ve müvekkil adı göstermez. Açıklama alanına da yazma.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `muhasebeplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `muhasebeplan` klasörünü seç. Proje adını `buroplan` yap, **Deploy** de. İlk derleme anahtar olmadığı için hata verebilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://buroplan.vercel.app`; ad doluysa Vercel başka bir adres verir). WhatsApp mesajlarındaki bağlantılar bu adresi kullanır.
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/**` (e-posta doğrulaması ve ekip daveti için).

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → büronu oluştur (örnek beyanname türleri ve 2027 bayramları eklenir) → **Müvekkil** ekle, kendi numaranı ve bir aylık ücret yaz → **Beyannameler**'de birini "Verildi" yap, tutarı WhatsApp'tan kendine gönder → müvekkil sayfasını telefonunda aç, evrak işaretle → **Dosyalar**'da bir dosya aç, tebliğ tarihinden süre hesaplat → **Ekip ve tatil**'den bir davet bağlantısı oluştur.

## Abonelik ve ödeme
- Planlar (**varsayım**, sahada test edilmeli): **Başlangıç 449 ₺** (tek kişi, 30 müvekkil), **Pro 899 ₺** (5 kullanıcı, 150 müvekkil), **Sınırsız 1.799 ₺** / ay, KDV hariç. Kişi ve müvekkil sınırı ile plana göre özellik farkı şimdilik uygulamada zorlanmaz.
- Ödeme alan büroyu şimdilik elle aktifleştir: Supabase **Table Editor → offices** satırında `plan` (`baslangic` / `pro` / `sinirsiz`) ve `paid_until` alanlarını doldur.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Bilinen sınırlar
- **Hesaplanan süreler yardımcıdır.** Özel kanunlardaki farklı kurallar bilinmez; mali tatil hesaba katılmaz. Her son günü mevzuattan ve GİB vergi takviminden doğrula.
- Dinî bayramların 2027 tarihleri hazırdır; 2028 ve sonrasını **Ekip ve tatil** sayfasında sen eklersin.
- GİB, UYAP, SGK ve muhasebe programlarına bağlanmaz. Beyanname göndermez, duruşma günü çekmez; tarihler elle girilir.
- Serbest meslek makbuzu kesmez; makbuzu e-SMM uygulamandan kes, numarasını buraya yaz. KDV ve stopaj oranını Ayarlar'dan güncel tut.
- Dosya yüklenmez; evrakın yalnızca gelip gelmediği tutulur.
- WhatsApp mesajları kendiliğinden gitmez; hazır metinle WhatsApp açılır, sen gönderirsin.
- Online ödeme yok; tahsilat panele elle yazılır.

## Geliştirme
```bash
cd muhasebeplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`offices` → `office_users` (owner / uzman / staff), `office_invites`, `days_off`, `duty_types` (beyanname türü ve son gün kuralı), `clients` → `client_duties`, `filings` (dönem başına beyanname), `doc_items` (aylık evrak), `matters` (dosya; `restricted` = gizli) → `matter_notes`, `hearings`; `tasks` (iş ve yasal süre), `meetings`, `charges` (ücret, KDV, stopaj), `payments`. Görünüm: `client_stats`. Dönemlik kayıtları `fill_office` açar, son günü `duty_due` ve `calc_deadline` hesaplar. Giriş yapmamış kişi yalnızca `public_office`, `public_slots`, `request_meeting`, `public_meeting`, `cancel_meeting`, `public_client`, `mark_docs` ve `public_invite` fonksiyonlarını çağırabilir.
