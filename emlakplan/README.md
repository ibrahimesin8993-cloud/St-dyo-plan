# EmlakPlan

Emlak ofisleri için portföy, müşteri talebi, otomatik eşleştirme, yer gösterme randevusu ve hizmet bedeli takibi SaaS'ı. Her ofis kendi hesabıyla kaydolur; verisi diğer ofislerden ayrı tutulur (Supabase Row Level Security).

**Özellikler**
- **Portföy**: satılık / kiralık; daire, villa, iş yeri, arsa, bina. Ofis içi portföy numarası, ada parsel, yetki bitiş tarihi, fiyat değişince eski fiyat. Mal sahibi, açık adres ve inilecek en düşük fiyat ayrı tabloda; yalnızca yönetim ve portföyün danışmanı görür.
- **Müşteri ve talep**: bir müşterinin birden çok talebi olabilir (bölge, oda, bütçe, metrekare). Aynı telefon ofiste iki kez kaydedilemez.
- **Eşleştirme**: talebe uyan aktif portföyler kendiliğinden listelenir. Bütçeyi en çok %10 aşan ya da istenenden en çok %10 küçük olanlar "yakın" diye gösterilir. "Moda Mah." ile "moda" aynı sayılır. Tek düğmeyle WhatsApp mesajı açılır ve "gönderildi" işaretlenir.
- **Gösterim takvimi**: haftalık görünüm. Aynı danışmana ya da aynı portföye çakışan gösterim veritabanı seviyesinde engellenir. Hatırlatma, sonuç (beğendi / düşünüyor / beğenmedi) ve not.
- **Taşınmaz gösterme belgesi**: ofis, müşteri ve taşınmaz bilgileri dolu gelir, yazdırılıp imzalatılır.
- **İşlemler**: satış ya da kiralama kaydı, iki taraftan hizmet bedeli, KDV, kısmi ödeme, alacak hatırlatma, danışman payı. Yasal sınırı aşan bedel kaydedilemez.
- **Online portföy sayfası** (`/p/ofis-adi-xxxx`): ziyaretçi ilanları gezer, yer görmek için saat ister ya da ne aradığını yazar. Yetki tarihi girilmemiş ya da süresi dolmuş portföy burada görünmez. 24 saatte aynı telefondan en fazla 5 istek.
- **Müşterinin sayfası** (`/t/...`): gönderilen portföylere "görmek istiyorum" der, randevularını görür. Mal sahibi, evini kaç kişinin gezdiğini ve beğendiğini görür (isim görünmez). Şifresiz, tahmin edilemez bağlantı; ofis yenileyebilir.
- 14 gün ücretsiz deneme, süre dolunca salt okunur (veritabanı da yazmayı reddeder); online sayfalar kapanır.

**KVKK**
- Özel nitelikli veri tutulmaz. T.C. kimlik numarası sisteme girilmez; gösterme belgesine elle yazılır.
- Roller: `owner` (ofis sahibi / broker), `staff` (yönetici / asistan), `agent` (danışman). Danışman bütün portföyü görür ama yalnızca kendi müşterilerini, kendisine gösterim atanan müşterileri ve kendi portföyünün mal sahiplerini görür. Danışman payları, işlemler ve ödemeler yalnızca yönetimdedir (hepsi RLS ile).
- Aydınlatma + telefon/WhatsApp iletişim izni zamanıyla kaydedilir. İzin işaretlenmemişse uygulama mesaj düğmesini kapatmaz, sorumluluk ofistedir. Toplu tanıtım mesajları İYS kurallarına tabidir.
- Müşterinin tüm verisini JSON olarak indirme (m.11, yönetim) ve kalıcı silme (yalnızca ofis sahibi; deneme bitmiş olsa da çalışır). Silinen müşterinin satış kaydı adsız kalır.
- Yasal metin şablonları: `/yasal/kvkk`, `/yasal/isleyen` (veri işleme sözleşmesi), `/yasal/musteri`, `/yasal/sozlesme`, `/yasal/iade`. Yayından önce bir KVKK avukatına kontrol ettirin. Supabase bölgesi olarak Frankfurt seçin.

**Teknoloji:** Next.js 15 (App Router) · Supabase (Postgres + giriş) · Vercel

## Yayına alma (kod bilmeden, yaklaşık 10 dakika)

Bu uygulama depodaki `emlakplan` klasöründedir. Diğer uygulamalardan **ayrı** bir Vercel projesi ve **ayrı** bir Supabase veritabanı kullanır.

1. [vercel.com/new](https://vercel.com/new) adresine GitHub hesabınla gir, bu depoyu seç. **Root Directory** alanında **Edit** de ve `emlakplan` klasörünü seç. Proje adını `emlakplan` yap, **Deploy** de. İlk derlemede veritabanı henüz olmadığı için site çalışmayabilir, sorun değil.
2. Vercel'de projeyi aç → **Storage** → **Create Database** → **Supabase** → bölge **Frankfurt (eu-central-1)** → oluştur ve bu projeye bağla. Anahtarlar (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `POSTGRES_URL_NON_POOLING`) kendiliğinden eklenir.
3. **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = Vercel'in verdiği adres (ör. `https://emlakplan.vercel.app`)
   - `NEXT_PUBLIC_SUPPORT_EMAIL` = destek e-posta adresin
4. **Deployments → ⋯ → Redeploy**. Derleme kaydında `[migrate] Şema kuruldu.` satırını görmelisin. (Görmezsen `supabase/migrations/0001_init.sql` dosyasını Supabase **SQL Editor**'de bir kez çalıştır.)
5. Supabase → **Authentication → URL Configuration**: *Site URL* = sitenin adresi, *Redirect URLs* = `https://SITENIN-ADRESI/auth/callback`.

### Dene
Siteyi aç → **14 gün ücretsiz dene** → e-postanı doğrula → ofisini oluştur (iki örnek portföy ve bir örnek müşteri eklenir) → panelde örnek eşleşmeyi gör → **Portföy**'den bir ev ekle, yetki bitiş tarihini gir → **Müşteriler**'den arayan birini ve talebini ekle → **Eşleşmeler**'den WhatsApp ile gönder → müşterinin sayfasını gizli pencerede aç, "Görmek istiyorum" de → randevu ver, gösterme belgesini yazdır → **Ayarlar**'daki bağlantıdan online portföyüne bak.

## Abonelik ve ödeme
- Planlar (varsayım, sahada test edilmeli): **Başlangıç 499 ₺**, **Pro 999 ₺**, **Ofis 1.899 ₺** / ay, KDV hariç. Fiyatlar `src/lib/plans.ts` dosyasında.
- Ödeme alan ofisi şimdilik elle aktifleştir: Supabase **Table Editor → offices** satırında `plan` (`tek` / `pro` / `kurum`) ve `paid_until` alanlarını doldur. Plan sınırları (danışman, portföy sayısı) uygulamada otomatik denetlenmez.
- Sonraki adım: iyzico / PayTR abonelik entegrasyonu.

## Danışman ve asistan hesabı
Arayüzü henüz yok. Önce **Danışmanlar** sayfasından danışmanı ekle. Kişi kendi e-postasıyla kaydolsun (ofis oluşturmadan), sonra Supabase SQL Editor'de
`insert into office_users (office_id, user_id, role, agent_id) values ('<ofis id>', '<kullanıcı id>', 'agent', '<danışman id>');`
Asistan için rol `staff`, danışman id `null` olabilir.

## Mevzuat notu ve bilinen sınırlar
- Aralık 2026'da [Taşınmaz Ticareti Hakkında Yönetmelik](https://www.lexpera.com.tr/mevzuat/yonetmelikler/tasinmaz-ticareti-hakkinda-yonetmelik) esas alındı: hizmet bedeli satışta toplam en çok %4, kiralamada en çok bir aylık kira (m.20, KDV hariç, aksi kararlaştırılmadıkça yarı yarıya); gösterme belgesi (m.19); ilanda yetki belgesi no, il, ilçe, mahalle, ada, parsel (m.14); işlem ya da yetki bitince ilanı 3 günde kaldırma; belgeleri en az 5 yıl saklama. Kurallar değişirse `fee_cap` ve ayar sınırları `0001_init.sql` içinde güncellenmelidir. Belge metni şablondur, hukukçuya kontrol ettir.
- [EİDS](https://www.emlakjet.com/blog/elektronik-ilan-dogrulama-sistemi-eids-nedir): mal sahibi ilan yetkisini e-Devlet'ten verir (en az 3 ay). EmlakPlan e-Devlet'e bağlı değildir; yetki bitiş tarihini ofis elle girer, doğruluğundan ofis sorumludur.
- Satış bedelinin güvenli ödeme sistemiyle ödenmesi [1 Aralık 2026'ya kadar zorunlu değildi](https://www.denetcilerymm.com.tr/2026/10/02/tasinmaz-ticareti-hakkinda-yonetmelikte-degisiklik/); güncel durumu Ticaret Bakanlığı'ndan kontrol et. EmlakPlan bu ödemeyi yapmaz ve takip etmez.
- Fotoğraf yüklenmez; portföye dış ilan ya da fotoğraf albümü bağlantısı eklenir. sahibinden, Hepsiemlak gibi sitelere otomatik ilan aktarımı yoktur.
- Yetkilendirme ve aracılık sözleşmesi üretmez. Kira sözleşmesi yenileme takibi yoktur.
- WhatsApp mesajları tek tek, elle gönderilir (`wa.me`, API ücreti yok). "Gönderildi" işareti mesaj penceresi açılınca konur; mesajın gerçekten gittiğini uygulama bilemez.

## Geliştirme
```bash
cd emlakplan
cp .env.example .env.local   # değerleri doldur
npm install
npm run dev
```

## Veri modeli
`offices` → `agents` (+ `agent_rates` pay oranı), `office_users` (rol + danışman) → `customers` (+ `customer_links`), `listings` (+ `listing_private` mal sahibi, adres) → `demands`, `offers` (gönderilen portföy ve cevap), `viewings`, `deals` → `payments`. `matches` görünümü talep ile portföyü eşleştirir, `deal_summary` borç ve payı hesaplar. Başka ofisin kaydına bağlantı bileşik yabancı anahtarlarla engellenir. Giriş yapmamış kullanıcı yalnızca `public_office`, `request_viewing`, `request_demand`, `public_customer` ve `answer_offer` fonksiyonlarını çağırabilir.
