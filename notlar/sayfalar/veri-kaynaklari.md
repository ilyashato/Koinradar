# Veri kaynakları

**Soru:** Veri nereden geliyor, nerede sorun çıkar?
**Son güncelleme:** 2026-11-27 · **Kaynak:** kod, deneyim

- Kripto: Binance (tarayıcıdan, `data-api.binance.vision` dahil). Binance ABD IP'lerini engelleyebilir (GitHub Actions riski).
- Borsa: Yahoo Finance, `netlify/functions/yahoo` aracılığıyla.
- Coin arz verisi: CoinGecko `/coins/markets` (ilk 1.500 coin) + `/global` → `data/arz.json` (`arz.yml`, günlük 06:15 TR). Aynı sembolde piyasa değeri en büyük olan alınır. Kilit açılım takvimi YOK. İsteğe bağlı `CG_KEY` secret'ı.
- Sektör/endeks üyeliği: Borsa İstanbul `https://www.borsaistanbul.com/datum/hisse_endeks_ds.csv` (`BILESEN KODU;BULTEN_ADI;ENDEKS KODU;ENDEKS ADI;…`) → `data/sektor.json` (`sektor.yml`, haftalık).
- SAR kripto: Binance spot (data-api.binance.vision) + vadeli listesi CoinGecko `derivatives/exchanges/binance_futures`; yalnız vadeli coinler Gate.io `futures/usdt/candlesticks`. GitHub sunucularından: fapi.binance.com 451, Bybit 403; Gate/OKX/MEXC/KuCoin açık (1 Ara 2026 denemesi).
- SAR verisi: `data/sar_*.json` (Actions: `sar.yml`, günlük 18:50 TR; kripto 03:20 TR).
- Temel veri: `data/temel.json` (`temel.yml`).
- **Yabancı payı (hisse bazında):** Finemar'da ve Yahoo'da yok; İş Yatırım "Günlük Yabancı Oranları" raporu denenecekti. **Karar bekliyor** (A: İş Yatırım çekme, C: elle besleme).
- Geliştirme ortamı (Claude'un sunucusu) Yahoo ve siteye erişemez; testler sahte veriyle yapılır, gerçek doğrulamayı kullanıcı yapar.
**Bağlantılar:** [acik-konular](acik-konular.md)
