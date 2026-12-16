# Sektör uygulamaları sırası

Her satır ayrı bir SaaS uygulamasıdır. Otomatik görev her çalıştığında, klasörü henüz hiçbir dalda (main veya açık PR dalları) bulunmayan **ilk** satırı yapar.
Hepsi aynı temelden türer: `danisanplan/` (Next.js 15 + Supabase, çok kiracılı, RLS, Türkçe, KVKK). Her uygulama kendi klasöründe, ayrı Vercel projesi (Root Directory = klasör adı) ve ayrı Supabase ile yayınlanır.

| # | Klasör | Ürün adı | Hedef işletme | Öne çıkan özellikler |
|---|--------|----------|---------------|----------------------|
| 1 | studyoplan (kök) | StüdyoPlan | Pilates, yoga, butik fitness | Ders paketi, kontenjan, bekleme listesi |
| 2 | danisanplan | DanışanPlan | Diyetisyen, psikolog, fizyoterapist | Randevu, seans notu, ölçüm, online randevu |
| 3 | kursplan | KursPlan | Kurs ve etüt merkezi, özel ders | Sınıf/grup, öğrenci-veli, yoklama, aylık taksit, veliye WhatsApp |
| 4 | kuaforplan | KuaförPlan | Kuaför, berber | Personel bazlı randevu takvimi, online randevu, prim hesabı, sadakat |
| 5 | guzellikplan | GüzellikPlan | Güzellik merkezi, lazer, cilt bakımı | Seans paketleri (ör. 8 seans lazer), cihaz/oda takvimi, öncesi-sonrası not |
| 6 | vetplan | VetPlan | Veteriner kliniği, pet kuaför | Hayvan sahibi + hayvan kartı, aşı takvimi ve hatırlatma, muayene notu |
| 7 | servisplan | ServisPlan | Oto servis, lastikçi, oto yıkama | Araç plakası kartı, iş emri, parça + işçilik, bakım hatırlatma |
| 8 | sahaplan | SahaPlan | Halı saha, tenis/padel kortu | Saatlik saha rezervasyonu, abonman takımlar, kapora |
| 9 | surucuplan | SürücüPlan | Sürücü kursu | Kursiyer dosyası, direksiyon dersi takvimi, sınav tarihleri, taksit |
| 10 | kresplan | KreşPlan | Anaokulu, kreş, gündüz bakımevi | Çocuk-veli kartı, günlük yoklama, aidat, veliye duyuru |
| 11 | emlakplan | EmlakPlan | Emlak ofisi | Portföy (ilan), müşteri talepleri, eşleştirme, gösterim randevusu |
| 12 | masaplan | MasaPlan | Restoran, kafe, meyhane | Masa rezervasyonu, online rezervasyon sayfası, gelmedi takibi |
| 13 | pansiyonplan | PansiyonPlan | Butik otel, pansiyon, bungalov | Oda takvimi, rezervasyon, kapora, misafir kaydı (KBS notu) |
| 14 | temizlikplan | TemizlikPlan | Ev/ofis temizlik şirketi | Ekip ve iş planı, adres kartı, periyodik iş, tahsilat |
| 15 | ustaplan | UstaPlan | Tadilat, tesisat, klima servisi | Teklif → iş emri, saha ekibi takvimi, malzeme, garanti takibi |
| 16 | fotoplan | FotoPlan | Fotoğraf stüdyosu, düğün fotoğrafçısı | Çekim takvimi, paket ve kapora, teslim durumu |
| 17 | muhasebeplan | BüroPlan | Mali müşavir, avukat bürosu | Müvekkil kartı, beyanname/duruşma takvimi, aylık ücret takibi |
