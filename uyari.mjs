// VIX Erken Uyarı: akademik olarak sınanmış öncü göstergeler + ULUDAĞ'ın VIX kesişmesi.
// Kaynak: Yahoo (^VIX, ^VIX3M), FRED CSV (BAMLH0A0HYM2, T10Y3M, NFCI, SAHMREALTIME). Çıktı: data/uyari.json
// Renk değişince Telegram'a yazar (TG_TOKEN/TG_CHAT). Kullanım: node uyari.mjs [--kuru]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { yahoo } from './sar.mjs';
import { execFileSync } from 'node:child_process';
const kuru = process.argv.includes('--kuru'), SITE = 'https://hatofinancial.netlify.app/uyari.html';
function csv(txt) { const L = txt.trim().split('\n').slice(1), t = [], c = [];
  for (const s of L) { const [d, v] = s.split(','); const x = parseFloat(v); if (isFinite(x)) { t.push(Date.parse(d.trim() + 'T00:00:00Z')); c.push(x); } }
  return c.length ? { t, c } : null; }
async function fred(id) {
  const key = process.env.FRED_KEY; // resmi API (GitHub IP'lerinden yalnız bu açık): https://fredaccount.stlouisfed.org/apikeys
  if (key) try { const r = await fetch(`https://api.stlouisfed.org/fred/series/observations?series_id=${id}&api_key=${key}&file_type=json&observation_start=1990-01-01`, { signal: AbortSignal.timeout(30000) });
    const j = await r.json(), t = [], c = []; for (const o of j.observations || []) { const x = parseFloat(o.value); if (isFinite(x)) { t.push(Date.parse(o.date + 'T00:00:00Z')); c.push(x); } }
    if (c.length) return { t, c }; console.warn('FRED API', id, j.error_message || 'boş');
  } catch (e) { console.warn('FRED API', id, e.message); }
  const U = [`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`]; // anahtarsız yedek (GitHub IP'lerinden genelde zaman aşımı)
  for (const u of U) {
    try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124 Safari/537.36', accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('HTTP ' + r.status); const d = csv(await r.text()); if (d) return d;
    } catch (e) { console.warn('FRED fetch', id, e.message, e.cause && (e.cause.code || e.cause.message)); }
    try { const d = csv(execFileSync('curl', ['-sSL', '--retry', '0', '--max-time', '20', '-A', 'Mozilla/5.0', u], { encoding: 'utf8', maxBuffer: 5e7 })); if (d) return d; }
    catch (e) { console.warn('FRED curl', id, String(e.message).slice(0, 200)); }
  }
  return null;
}
// haftalık: her ISO haftanın son değeri (kapanış) ve en yükseği
function haftalik(d) { const o = { t: [], c: [], h: [], l: [] }; let k0 = null;
  for (let i = 0; i < d.t.length; i++) { const dt = new Date(d.t[i]), wd = (dt.getUTCDay() + 6) % 7, k = Math.floor((d.t[i] - wd * 864e5) / 864e5);
    const hi = d.h ? d.h[i] : d.c[i], lo = d.l ? d.l[i] : d.c[i];
    if (k !== k0) { o.t.push(d.t[i]); o.c.push(d.c[i]); o.h.push(hi); o.l.push(lo); k0 = k; } else { const j = o.t.length - 1; o.t[j] = d.t[i]; o.c[j] = d.c[i]; o.h[j] = Math.max(o.h[j], hi); o.l[j] = Math.min(o.l[j], lo); } }
  return o; }
const ema = (x, n) => { const a = 2 / (n + 1), o = [x[0]]; for (let i = 1; i < x.length; i++) o.push(a * x[i] + (1 - a) * o[i - 1]); return o; };
const r2 = x => x == null ? null : Math.round(x * 100) / 100, gun = t => new Date(t).toISOString().slice(0, 10);
const son = (w, n = 156) => ({ t: w.t.slice(-n).map(gun), c: w.c.slice(-n).map(r2) });

const [vixD, v3D, hy, eg0, nf, sahm] = await Promise.all([yahoo('^VIX', false), yahoo('^VIX3M', false), fred('BAMLH0A0HYM2'), fred('T10Y3M'), fred('NFCI'), fred('SAHMREALTIME')]);
let eg = eg0;

if (!eg) { const [tn, ir] = await Promise.all([yahoo('^TNX', false), yahoo('^IRX', false)]); // yedek: Yahoo 10 yıllık − 13 haftalık
  if (tn && ir) { const m = new Map(ir.t.map((t, i) => [gun(t), ir.c[i]])); eg = { t: [], c: [] }; for (let i = 0; i < tn.t.length; i++) { const y = m.get(gun(tn.t[i])); if (y != null) { eg.t.push(tn.t[i]); eg.c.push(tn.c[i] - y); } } console.log('Faiz eğrisi Yahoo yedeğinden'); } }
const K = [];
// 1) Kredi farkı: 52 haftalık dipten +1 puan
if (hy) { const w = haftalik(hy), n = w.c.length - 1, dip = Math.min(...w.c.slice(Math.max(0, n - 52), n + 1)), fark = w.c[n] - dip;
  K.push({ id: 'kredi', ad: 'Şirket borçlanma riski', kisa: 'Riskli şirketlerin borç faizi, devlet faizinin ne kadar üstünde (HY OAS)',
    renk: fark >= 1 ? 'kirmizi' : fark >= 0.6 ? 'sari' : 'yesil', deger: `%${r2(w.c[n])}`, alt: `Son 1 yılın dibinden +${r2(fark)} puan (alarm eşiği +1,00)`,
    ne: 'Yatırımcılar şirketlere borç verirken daha fazla faiz istemeye başlarsa korku artıyor demektir. Bu fark son 1 yılın en düşüğünden 1 puan açılınca alarm verir.',
    gecmis: 'Temmuz 2007 (2008 krizinden 14 ay önce) ve Kasım 2018 (pandemi çöküşünden 15 ay önce) yandı. 1997’den beri 8 sinyalin 6’sında 2 yıl içinde VIX 40’ı geçti.',
    kaynak: 'Gilchrist & Zakrajšek (2012); Credit Suisse: son 9 borsa zirvesinin 8’inde önceden açıldı', esik: dip + 1, seri: son(w), tarih: gun(w.t[n]) }); }
else K.push({ id: 'kredi', ad: 'Şirket borçlanma riski', kisa: 'Riskli şirketlerin borç faizi, devlet faizinin ne kadar üstünde (HY OAS)', renk: 'gri', deger: '—', alt: 'Veri bekleniyor: FRED anahtarı eklenince otomatik gelecek',
  ne: 'En güçlü öncü göstergelerden biri. Kaynağı (FRED) GitHub sunucularına yalnız ücretsiz API anahtarıyla veri veriyor.', gecmis: 'Temmuz 2007 ve Kasım 2018’de krizden 14–15 ay önce yandı.', kaynak: 'Gilchrist & Zakrajšek (2012)', tarih: '—' });
// 2) Getiri eğrisi 10Y–3M: ters dönme ve düzelme
if (eg) { const w = haftalik(eg), n = w.c.length - 1, x = w.c; let dz = null, ters = x[n] < 0;
  for (let i = 13; i <= n; i++) if (x[i] > 0 && x.slice(i - 13, i).every(v => v < 0)) dz = i;
  const dzAy = dz != null ? (w.t[n] - w.t[dz]) / 2.63e9 : null, aktif = dzAy != null && dzAy <= 12;
  K.push({ id: 'egri', ad: 'Faiz eğrisi', kisa: '10 yıllık ABD faizi eksi 3 aylık faiz (10Y–3M)',
    renk: aktif ? 'kirmizi' : ters ? 'sari' : 'yesil', deger: `${x[n] > 0 ? '+' : ''}${r2(x[n])} puan`,
    alt: aktif ? `Ters dönmeden çıktı: ${gun(w.t[dz])} (${Math.round(dzAy)} ay önce)` : ters ? 'Ters dönmüş: kısa vade faizi uzun vadeden yüksek' : (dz != null ? `Normal. Son düzelme ${gun(w.t[dz])}` : 'Normal'),
    ne: 'Normalde uzun vadeli faiz kısa vadeliden yüksektir. Tersine dönerse (eksi) piyasa kötü günler bekliyor demektir; asıl tehlike, bu ters durum bitip eğri yeniden artıya geçtikten sonraki 1 yıldır.',
    gecmis: 'Mayıs 2007, Ekim 2019 ve Aralık 2024’teki düzelmelerin hepsinden sonra 2 yıl içinde VIX 40’ı gördü (4’te 4).',
    kaynak: 'Estrella & Mishkin; New York Fed resesyon modeli', esik: 0, seri: son(w), tarih: gun(w.t[n]) }); }
// 3) VIX seviyesi + 4) ULUDAĞ kesişmesi
if (vixD) { const w = haftalik(vixD), n = w.c.length - 1, v = w.c[n];
  K.push({ id: 'vix', ad: 'Korku endeksi (VIX)', kisa: 'ABD borsasında önümüzdeki 30 gün için beklenen sallantı',
    renk: v >= 40 ? 'kirmizi' : v >= 25 ? 'sari' : 'yesil', deger: String(r2(v)), alt: v >= 40 ? '40 üstü: kriz bölgesi' : v >= 25 ? '25–40: tedirgin' : '25 altı: sakin',
    ne: 'Yükseldikçe piyasa daha çok korkuyor. 25 üstü dikkat, 40 üstü kriz bölgesi. ULUDAĞ’ın SAR seviyeleri: haftalık direnç 36–40, sonra 50–55.',
    gecmis: 'Zirveler: Ekim 2008’de 96, Mart 2020’de 85, Ağustos 2024’te 66, Nisan 2025’te 60.', kaynak: 'Cboe', esik: 25, seri: son(w), tarih: gun(w.t[n]) });
  // ULUDAĞ'ın kesişmesi: VIX haftalık 150 / 300 ağırlıklı ortalama (WMA) yukarı kesişmesi. 2007-12 ve 2019-03'te 10–12 ay önce yandı.
  const wma = (x, n) => x.map((_, i) => { if (i < n - 1) return null; let s = 0, d = 0; for (let k = 0; k < n; k++) { s += x[i - k] * (n - k); d += n - k; } return s / d; });
  const e1 = wma(w.c, 150), e2 = wma(w.c, 300), fk = e1[n] - e2[n]; let kes = null, yon = null;
  for (let i = n; i > 300; i--) if (e1[i - 1] != null && e2[i - 1] != null && (e1[i] - e2[i]) * (e1[i - 1] - e2[i - 1]) < 0) { kes = i; yon = e1[i] > e2[i] ? 'yukari' : 'asagi'; break; }
  const AYL = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], ay = (t, m) => { const d = new Date(t); d.setUTCMonth(d.getUTCMonth() + m); return `${AYL[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const gecen = kes != null ? Math.floor((w.t[n] - w.t[kes]) / 2.63e9) : null, aktif = fk > 0 && yon === 'yukari';
  const pencere = aktif && gecen >= 10 && gecen <= 14, kesV = kes != null ? r2(w.c[kes]) : null;
  K.push({ id: 'uludag', ad: 'VIX uzun vade ortalama kesişmesi', kisa: 'VIX’in ~3 yıllık ortalaması (150 hafta), ~6 yıllığını (300 hafta) yukarı kesti mi',
    renk: pencere ? 'kirmizi' : aktif ? 'sari' : 'yesil', deger: aktif ? `${gecen + 1}. ay` : 'İptal',
    alt: aktif ? `Kesişme ${gun(w.t[kes])} (VIX ${kesV}). Geçmişte etki 10–14 ay sonra: ${ay(w.t[kes], 10)} – ${ay(w.t[kes], 14)}${pencere ? ' — ŞU AN PENCEREDE' : ''}`
      : `Ortalamalar tekrar aşağı kesti${kes != null ? ` (${gun(w.t[kes])})` : ''}: sinyal iptal`,
    ne: `ULUDAĞ’ın kendi kesişmesi DEĞİL: 21.12.2026’da “kesişme VIX’te değil, geçmiş zirveler doğru” dedi. Bu kutu, onun verdiği tarihlere (2007 sonu, 2019) VIX’in kendisinde en çok uyan ölçü; ayrı bir uyarı olarak izleniyor. Uzun vadeli korku ortalaması yükseliyorsa, piyasanın taban korkusu kalıcı olarak yukarı kaymış demektir. Kendi sözü: “VIX’i düşük piyasada devreye sokmuyorlar; önce çoğu enstrüman yükselir, 10–14 ay sonra etki eder, arada tepkiler olur.” ${aktif && kesV >= 30 ? 'Dikkat: bu sefer kesişme VIX yüksekken (' + kesV + ') geldi; 2007 ve 2019’da sakin piyasada (14–23) gelmişti. Kriz içinde gelen 2001 kesişmesi sonrası büyük patlama olmadı.' : ''} Ortalamalar tekrar aşağı keserse kutu yeşile döner ve Telegram’dan “iptal” mesajı gelir.`,
    gecmis: 'Tem 1996 → 27 ay sonra VIX 50 (borsa önce +%86). Eyl 2001 → kriz içindeydi. Ara 2007 → 10 ay sonra VIX 96, S&P −%54. Haz 2016 → 20 ay sonra VIX 50. Mar 2019 → 12 ay sonra VIX 85, S&P −%32. 5 sinyalin 2’si büyük kriz, 2’si orta stres.',
    kaynak: 'Kendi testimiz, haftalık VIX 1990–2026',
    seri: { t: son(w).t, c: e1.slice(-156).map(r2), c2: e2.slice(-156).map(r2) }, tarih: gun(w.t[n]),
    takvim: aktif ? { kes: gun(w.t[kes]), bas: ay(w.t[kes], 10), bit: ay(w.t[kes], 14), gecen } : null });
  // 5) VIX/VIX3M
  if (v3D) { const w3 = haftalik(v3D), m = new Map(w3.t.map((t, i) => [gun(t), w3.c[i]])), R = { t: [], c: [] };
    for (let i = 0; i < w.t.length; i++) { const y = m.get(gun(w.t[i])); if (y) { R.t.push(w.t[i]); R.c.push(w.c[i] / y); } }
    const q = R.c.length - 1, r = R.c[q];
    K.push({ id: 'vade', ad: 'Korkunun vadesi', kisa: 'Bu ayın korkusu, 3 ay sonrasının korkusuna oranla (VIX / VIX3M)',
      renk: r >= 1 ? 'kirmizi' : r >= 0.92 ? 'sari' : 'yesil', deger: String(r2(r)), alt: r >= 1 ? '1 üstü: piyasa korkuyu şimdi yaşıyor' : '1 altı: normal düzen',
      ne: 'Normalde uzak gelecek daha belirsiz sayılır, oran 1’in altındadır. 1’i geçerse korku “şimdi” demektir; genelde krizin içindeyken yanar, erken uyarı değil teyittir.',
      gecmis: '2008, 2020, Ağustos 2024 ve Nisan 2025 çöküşlerinde 1’in üstüne çıktı.', kaynak: 'Cboe vade yapısı', esik: 1, seri: son({ t: R.t, c: R.c }), tarih: gun(R.t[q]) }); } }

// 6) VIX3M / VIX vadeli endeksi (SPVXSP) paritesinde ULUDAĞ'ın LRC kesişmesi (300, haftalık) — UVXY/SVXY'nin takip ettiği endeks
const linreg = (x, n) => x.map((_, i) => { if (i < n - 1) return null; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = 0; k < n; k++) { const y = x[i - n + 1 + k]; sx += k; sy += y; sxy += k * y; sxx += k * k; } const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; return a + b * (n - 1); });
let spv = null; for (const sym of ['^SPVXSP', '^SPVXSTR', '^SPVIXSTR']) { try { spv = await yahoo(sym, false); } catch (e) {} if (spv && spv.c && spv.c.length > 1500) { console.log('VIX vadeli endeksi:', sym); break; } spv = null; }
if (v3D && spv) {
  const a = haftalik(v3D), b = haftalik(spv), m = new Map(b.t.map((t, i) => [gun(t), i])), R = { t: [], h: [], l: [], c: [] };
  for (let i = 0; i < a.t.length; i++) { const j = m.get(gun(a.t[i])); if (j != null && b.l[j] > 0) { R.t.push(a.t[i]); R.h.push(a.h[i] / b.h[j]); R.l.push(a.l[i] / b.l[j]); R.c.push(a.c[i] / b.c[j]); } }
  const U = linreg(R.h, 300), A = linreg(R.l, 300), n = R.t.length - 1, ks = [];
  for (let i = 1; i <= n; i++) if (U[i - 1] != null && (U[i] - A[i]) * (U[i - 1] - A[i - 1]) < 0) ks.push({ i, tur: U[i] > A[i] ? 'turuncu' : 'yeşil' });
  const son = ks[ks.length - 1], yakin = ks.filter(k => (R.t[n] - R.t[k.i]) / 864e5 <= 365), ilk = yakin[0];
  const AYL = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'], ay = (t, k) => { const d = new Date(t); d.setUTCMonth(d.getUTCMonth() + k); return `${AYL[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
  const gecen = ilk ? Math.floor((R.t[n] - R.t[ilk.i]) / 2.63e9) : null, pencere = ilk && gecen >= 10 && gecen <= 14;
  K.push({ id: 'vadeli', ad: 'Öncü adayı: VIX vadeli paritesinde kesişme', kisa: 'VIX3M ÷ VIX vadeli endeksi (UVXY/SVXY’nin takip ettiği), ULUDAĞ’ın LRC kesişmesi, 300 hafta',
    renk: pencere ? 'kirmizi' : yakin.length ? 'sari' : 'yesil', deger: yakin.length ? `${gecen + 1}. ay` : 'Kesişme yok',
    alt: yakin.length ? `Son 1 yılda ${yakin.length} kesişme (ilki ${gun(R.t[ilk.i])} ${ilk.tur}, sonuncusu ${gun(R.t[son.i])} ${son.tur}). 2019 örneğine göre etki: ${ay(R.t[ilk.i], 10)} – ${ay(R.t[ilk.i], 14)}${pencere ? ' — ŞU AN PENCEREDE' : ''}` : 'Son 1 yılda kesişme yok',
    ne: 'ULUDAĞ “kesişme VIX’te değil” dedi ve sonra UVXY/SVXY’yi işaret etti. Bu ikisinin takip ettiği VIX vadeli endeksini 3 aylık VIX’e oranlayıp onun kendi LRC kesişme göstergesini (300 hafta, haftalık) uyguladık: veri olan dönemde yalnız 2018–2019’da (Mart 2020 çöküşünden 12 ay önce) ve Kasım 2026’da kesişti. Tahmindir; 2007 doğrulanamıyor çünkü endeks verisi 2012’de başlıyor.',
    gecmis: 'Turuncu 29 Eki 2018, yeşil 18 Mar 2019 → 12 ay sonra Mart 2020, VIX 85. Turuncu 2 Kas 2026, yeşil 16 Kas 2026 → şimdi.',
    kaynak: 'Kendi testimiz; ULUDAĞ LRC kesişme kodu (linreg high/low, 300)', seri: { t: R.t.slice(-156).map(gun), c: U.slice(-156).map(v => v == null ? null : +v.toFixed(4)), c2: A.slice(-156).map(v => v == null ? null : +v.toFixed(4)) }, tarih: gun(R.t[n]),
    takvim: ilk ? { kes: gun(R.t[ilk.i]), bas: ay(R.t[ilk.i], 10), bit: ay(R.t[ilk.i], 14), gecen } : null, cizgi: 'Mavi: orta üst bant · gri: orta alt bant' });
} else K.push({ id: 'vadeli', ad: 'Öncü adayı: VIX vadeli paritesinde kesişme', kisa: 'VIX3M ÷ VIX vadeli endeksi, ULUDAĞ’ın LRC kesişmesi', renk: 'gri', deger: '—', alt: 'VIX vadeli endeksi verisi alınamadı', ne: 'Veri kaynağı bulunamadı; düzeltilecek.', gecmis: 'Turuncu Eki 2018, yeşil Mar 2019 → Mart 2020. Turuncu ve yeşil Kas 2026.', kaynak: 'Kendi testimiz', tarih: '—' });
// Teyit: NFCI, Sahm
const T = [];
if (nf) { const n = nf.c.length - 1; T.push({ ad: 'Finansal koşullar (Chicago Fed NFCI)', deger: r2(nf.c[n]), renk: nf.c[n] > 0 ? 'kirmizi' : 'yesil', not: nf.c[n] > 0 ? 'Sıfır üstü: kredi koşulları sıkı' : 'Sıfır altı: koşullar gevşek', tarih: gun(nf.t[n]) }); }
if (sahm) { const n = sahm.c.length - 1; T.push({ ad: 'Sahm kuralı (işsizlik)', deger: r2(sahm.c[n]), renk: sahm.c[n] >= 0.5 ? 'kirmizi' : sahm.c[n] >= 0.3 ? 'sari' : 'yesil', not: sahm.c[n] >= 0.5 ? '0,5 üstü: resesyon başlamış olabilir' : '0,5 altı: resesyon işareti yok', tarih: gun(sahm.t[n]) }); }

const ana = K.filter(k => ['kredi', 'egri', 'vix', 'vade'].includes(k.id)), kir = ana.filter(k => k.renk === 'kirmizi').length, sar = ana.filter(k => k.renk === 'sari').length;
const genel = kir >= 2 ? 'kirmizi' : kir === 1 || sar >= 2 ? 'sari' : 'yesil';
const cumle = genel === 'kirmizi' ? 'Alarm: birden fazla güvenilir gösterge aynı anda yanıyor. Riskli varlıklarda dikkatli ol.'
  : genel === 'sari' ? 'Dikkat: bazı göstergeler bozuluyor ama tablo net bir kriz demiyor. Takipte kal.' : 'Sakin: güvenilir göstergelerin hiçbiri alarm vermiyor.';
const eks = K.filter(k => k.renk === 'gri').map(k => k.ad.toLowerCase());
const out = { guncel: new Date().toISOString(), genel, cumle: cumle + (eks.length ? ` (${eks.join(', ')} verisi henüz yok)` : ''), kir, sar, kartlar: K, teyit: T };
if (!K.length) { console.error('Hiç veri alınamadı'); process.exit(1); }
writeFileSync('data/uyari.json', JSON.stringify(out));
console.log(genel, cumle, K.map(k => `${k.id}:${k.renk}:${k.deger}`).join(' | '));

// Telegram: renk değişimi
const SF = 'data/uyari_durum.json', st = existsSync(SF) ? JSON.parse(readFileSync(SF, 'utf8')) : null, yeni = { genel }, RE = { kirmizi: '🔴', sari: '🟡', yesil: '🟢', gri: '⚪' }, L = [];
for (const k of K) { yeni[k.id] = k.renk; if (st && st[k.id] && st[k.id] !== k.renk) L.push(`${RE[k.renk]} ${k.ad}: ${k.deger} — ${k.alt}`); }
if (st && st.genel !== genel) L.unshift(`${RE[genel]} GENEL DURUM: ${cumle}`);
if (L.length) { const msg = `📡 VIX Erken Uyarı\n\n${L.join('\n\n')}\n\n${SITE}\nKişisel proje, yatırım tavsiyesi değildir.`, tok = process.env.TG_TOKEN, chat = process.env.TG_CHAT;
  if (kuru || !tok || !chat) console.log('--- (gönderilmedi) ---\n' + msg);
  else await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: msg, disable_web_page_preview: true }) }).then(r => console.log('Telegram', r.status)); }
else if (!st) console.log('İlk çalışma: durum kaydedildi, bundan sonra renk değişimleri Telegram’a gidecek.');
if (!kuru) writeFileSync(SF, JSON.stringify(yeni));
