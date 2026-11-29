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
