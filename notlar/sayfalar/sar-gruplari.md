# SAR filtre grupları

**Soru:** SAR sinyalleri long/short/kâr al olarak nasıl ayrıldı?
**Son güncelleme:** 2026-11-27 · **Kaynak:** kullanıcı isteği (24 Kas), `sar.html`, `page.html` `SAR_GRP`

- 🟢 **Long giriş (dip/destek tepkisi):** alt_yana, igneli, cakisma, dip6a, aylik_tepki, lrc_alt, derin, birlesme, tek, igne.
- 🟢 **Long onay (kesişme/momentum):** kes_teyitli, kes_ideal, kes_turuncu, kes_yesil, kes_usd, kes_btc, tsi_yesil, med_ust, cekim_ust, direnc_asildi.
- 🟡 **Kâr al / dikkat:** lrc_ust, lrc_pahali, h_tukendi, med_fark, kes_risk.
- 🔴 **Short / uzak dur:** ust_yana, destek_kayip, trend_bozuk, med_alt, cekim_alt.
- Her grupta "Herhangi biri" düğmesi (en az biri). Tek tek seçilenler birlikte (VE) aranır.
- İki yerde uygulandı: **SAR Radar** sayfası (`sar.html`) ve **Sinyaller paneli** (Kripto/Borsa).
- Sinyalleri gruplara koyma benim yorumum; kullanıcı itiraz ederse değişir.
**Bağlantılar:** [referans-mumu](referans-mumu.md), [telegram-bildirim](telegram-bildirim.md)

## Zaman dilimi seçimi (29 Kas)
- Kısa/Orta/Uzun vadenin altında: Hepsi + o vadenin dilimleri. Tek dilim seçilince `ana` ve `lv` o dilim olur; medyan/TSI/LRC en yakın G/H/A'dan. Eşleme Claude'un yorumu. Seçim piyasa+vade başına tarayıcıda saklanır.

## VIX paritesi kuralı (ULUDAĞ, 6 Eyl / 28 Ağu / 1 Ara 2026 paylaşımları)
- VIX/X paritesinde LRC kesişmesi → X, VIX yükselişinde daha çok düşer ("uzak dur"). Kesişmenin zaman dilimi büyüdükçe etki büyür.
- Etki: kesişmeden en erken 25, en geç 75 gün sonra; son örnek 68. gün. Örnek: VIX/XAGUSD 13 Mayıs kesişme, gümüş 90'dan ezildi.
- Beklenti (VIX çıkışında): en çok etkilenen gümüş, platin, Nasdaq, BTC, ETH, gelişmekte olan para birimleri (TL hariç), petrol (savaş kaynaklı değilse); az: altın, BIST; olumlu: DXY ve altın rasyoları.
- VIX seviyeleri: ~14 temasında tüm SAR'lar üstte → çekim kuvveti, aşırı yükseliş; sonra direnç olur. Haftalık SAR'lar 18–25 ara direnç; aylık ilk SAR 36, son 50; 50–55 aylık/3A/6A ortak direnç, buraya kadar düşenler alım fırsatı.
- "Öncü parite" adını vermiyor; sitede yok. Gelişmekte olan para birimleri verisi yok (AUD/USD vekil).

## Kesişme şartları (ULUDAĞ, 27.08.2025 — "başarı oranı %80")
1. En az iki kesişme olsun. 2. Kesişen bantların yönü yukarı, en kötü yatay. 3. TSI günlük ve haftalıkta yeşil. 4. ETH ve BTC medyan üstünde; altındaysa kesişmeye bakılmaz (örnek: BTC 98 / ETH 3220 altına düşünce 74 bin / 1400'e indi).
- Sitede: `kes_kural` sinyali ("4 şartlı kesişme", Long onay grubu), kartta şart listesi, kripto özetinde BTC/ETH medyan kapısı. "Son 60 günlük bar / 26 haftalık bar içinde ≥2 kesişme" ve "haftalık medyan" eşlemesi Claude'un yorumu.

## Haftalık SAR kuralları (ULUDAĞ, 30.12.2024)
1. Fiyat düşüp haftalık SAR'a temas ederse oyalama yapar.
2. Oyalamada haftalık SAR'lar yaklaşırsa oyalama biter: temas ederse tepki, etmezse yükseliş; iki durumda da yön yukarı (tek SAR kalsa bile yeter). Süre bir hafta.
- Sitede: `h_oyalama` (temas ya da %1,5 içinde), `h_yaklasti` (SAR'ın gelecek hafta değeri fiyata ≤%4 ve yükseliyor). Eşikler Claude'un yorumu.

## 68·95·99,7 kuralı (ULUDAĞ, Oca–Ağu 2025)
- Zirveden düşüş: %68 ilk tepki, %95 asıl alım (en etkili tepki), %99,7+ görmezden gel. Tam rakama odaklanma, 2–3 puan üstü/altı olur.
- Kesişmeler özellikle %85–95 (bazen %90–95) düşen coinlerde; son kesişme turuncu olmalı; yeşil ile turuncu arasında düzeltme; LRC orta bandı V yapar.
- Yeni coinler ~1 yıl sonra kurala uyar. Majörlere bakılmaz. Milyon coin yok, sadece Binance. %95 düşenlerin eski zirveye dönme oranı ~%4,7.
- Hissede: ideal kesişmeden önce %70–85 düzeltme; "zirveden değil, %50 düştükten sonra alırız"; günlük kesişmeler %70+ düşen spekülatif hisselerde.
- 6 aylık SAR'a temas ≈ %90–95 düşüş (kripto); 6 aylık SAR teması + kesişme → %80–90 yukarı tepki.
- Sitede: z_kes / z95 / z68 (alım), z_erken / z997 / z_yeni (uzak dur). Eşikler: kripto 65/92/99,7, borsa 50/70/95. "Fiyat hâlâ dipte" = şu anki düşüş en derinin 15 puan içinde. Bunlar Claude'un yorumu.
