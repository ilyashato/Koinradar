# Günlük (en yeni en üstte)

- 2026-12-02 — Üst menü: Kripto · Borsa · Makro · SAR. Borsa'nın altında Teknik / Temel alt sekmesi. Yeni **Makro** sayfası (`makro.html`): TradingView izleme listesi gibi akış (Kripto, Faizler, Emtia, Dolar, Endeksler, Türkiye, Rasyolar), bölümler açılır/kapanır, satıra dokununca gün aralığı + 5 gün + SAR durumu + SAR Radar linki; altında SAR durum çubukları. Canlı: Yahoo (Netlify fonksiyonu, 5d) + Binance, 60 sn'de bir. SAR Radar'da `?m=makro&k=ALTIN` ile doğrudan kart. Filtreler SAR Radar ve Borsa Temel'de katlanır kutuda (varsayılan kapalı, "N açık" yazar).
- 2026-12-01 — SAR kripto evreni 178 → 633 coin: tüm Binance spot USDT (ilk 200 sınırı kaldırıldı) + Binance vadeli. Vadeli listesi CoinGecko'dan (Binance fapi GitHub'dan 451 veriyor); yalnız vadelide olanların mumları Gate.io vadeliden. Vadelideki hisse/emtia/ETF kontratları hariç (arz.json'da olmayanlar). SAR Radar'da "Piyasa türü: Hepsi / Spot / Vadeli / Yalnız vadeli". Deneme için açılan `probe` dalı silinemedi (zararsız).
- 2026-11-29 — SAR Radar filtreleri: üstte yapışkan "N filtre açık · ✕ Hepsini temizle" çubuğu; SAR filtrelerinde "Hepsi (filtre yok)"; LRC'de "Hepsi (filtre yok)" ve yüzde seçilmeden kanal/bant/yön gizli (seçili görünüp aslında kapalı olma karışıklığı giderildi); "Herhangi biri" seçili değilken artık kesik çizgili.
- 2026-11-29 — Hata düzeltme: sert düşmüş coinlerde (UNI, CVC) haftalık LRC alt bandı sıfırın altına iniyordu → "%-283 uzaklık" ve yanlış "LRC 2 katı pahalı". Artık böyle kanal "geçersiz" sayılıyor (motor `bozuk`, sayfa da eski veriyi düzeltiyor). Etiketler zaman dilimini yazıyor: "Günlük LRC alt bandın altı", "Haftalık LRC 2 katı".
- 2026-11-29 — SAR Radar: vadenin altında "Zaman dilimi" seçimi (Hepsi / vadenin SAR zaman dilimleri; tek dilim seçilince sinyaller, destek/direnç, medyan, TSI ve grafik o dilime göre). Ayrıca: "+N daha" dokununca açılıyor, renk açıklaması, sekmeler tek satır kaydırmalı, başa dön düğmesi. Hiçbir şey silinmedi.
- 2026-11-29 — Borsa'ya sektör/endeks seçimi (Üretim/Sınai alt sektörleri, Hizmetler: ulaştırma, ticaret, elektrik…, Mali, Teknoloji, BIST 30/50/100). Veri: Borsa İstanbul resmî `hisse_endeks_ds.csv` → `sektor.mjs` + `sektor.yml` (pazartesi 08:10 TR). Detayda "Sektör:" satırı.
- 2026-11-28 — Arz kartına "Cüzdan dağılımı": Bubblemaps ve explorer (Etherscan/BscScan/Solscan…) en büyük cüzdanlar linkleri. Kullanıcı seçimi: ücretsiz link (Bubblemaps API ücretli). Kontrat adresleri CoinGecko'dan.
- 2026-11-28 — Coin detayına "Arz ve piyasa değeri" kartı (piyasa değeri, FDV, dolaşım oranı, seyrelme riski, "Bu fiyat olursa?" hesabı) + Sinyaller'e "Arz" filtreleri. Veri: CoinGecko, `arz.mjs` + `arz.yml` (günlük 06:15 TR).
- 2026-11-27 — `notlar/` hafıza klasörü kuruldu; mevcut bilgiler sayfalara işlendi.
- 2026-11-24 — SAR Radar sayfasında filtreler Long giriş / Long onay / Kâr al / Short gruplarına ayrıldı (`sar.html`). Telegram ayarındaki SAR anahtarı hatası düzeltildi.
- 2026-11-24 — Sinyaller panelinde (Kripto/Borsa) SAR sinyalleri aynı 4 gruba ayrıldı + "herhangi biri" düğmeleri.
- 2026-11-23 — Telegram bildirimi (saatlik, `bildir.mjs` + `bildir.yml`) kuruldu; BotFather botu açıldı, `TG_TOKEN`/`TG_CHAT` GitHub Secrets'a eklendi.
- 2026-11-19 — Referans mumu formasyonu eklendi (filtre + grafik katmanı).
- 2026-11-14 — Kripto için ayrı adres `kripto.html` (ana adres Borsa olunca Kripto sekmesi açılmıyordu).
- 2026-11-09 — X'te paylaş iş akışı (`paylas.mjs` + `paylas.yml`) kuruldu, elle tetiklenir.
- 2026-11-09 — Ana adres Borsa Radarı'nı açıyor (`_redirects`).
- 2026-11-08 — Gösterge yön bilgisi (RSI/MFI/CMF/MACD/SMI/Fisher/WT/Vortex/Demand Index), bant içi aralık yazıları, sınır çizgisi etiketleri, önemli seviyeler kırmızı.
