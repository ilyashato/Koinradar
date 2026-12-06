// SAR Radar veri üreticisi: BIST (Yahoo) ve Kripto (Binance) günlük mumlarını çeker, sar_engine ile analiz eder,
// data/sar_borsa.json, data/sar_kripto.json ve sinyal günlüğü data/sar_log.json yazar.
// Kullanım (Node 18+):
//   node sar.mjs                 → ikisi
//   node sar.mjs --only borsa    → yalnız BIST   (--only kripto)
//   node sar.mjs --list THYAO,ASELS   → deneme (borsa) / --list BTCUSDT,ETHUSDT (kripto)
//   node sar.mjs --top 150       → kriptoda hacme göre ilk N parite (varsayılan 200)
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { analyze, resample, lrc, adjustSplits, MAKRO, makroSyms, makroBuild } from './sar_engine.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36', Accept: 'application/json' };

// BIST evreni: ULUDAĞ "BIST LRC KESISME TARAMA" listesindeki hisseler
// Borsa Teknik sayfasındaki tüm hisseler (page.html) + ULUDAĞ tarama listesi; ikisinde de SAR puanı olsun
const ULUDAG = `A1CAP ACSEL ADEL ADESE ADGYO AEFES AFYON AGESA AGHOL AGROT AGYO AHGAZ AHSGY AKBNK AKCNS AKENR AKFGY AKFIS AKFYE AKGRT AKMGY AKSA AKSEN AKSGY AKSUE AKYHO ALARK ALBRK ALCAR ALCTL ALFAS ALGYO ALKA ALKIM ALKLC ALMAD ALTIN ALTKST ALTNY ALTSPT ALTTHV ALVES ANELE ANGEN ANHYT ANSGR ARASE ARCLK ARDYZ ARENA ARMGD ARSAN ARTMS ARZUM ASELS ASGYO ASTOR ASUZU ATAGY ATAKP ATATP ATEKS ATKMP ATLAS ATSYH AVGYO AVHOL AVOD AVPGY AVTUR AYCES AYDEM AYEN AYES AYGAZ AZTEK BAGFS BAHKM BAKAB BALAT BALSU BANVT BARMA BASCM BASGZ BAYRK BEGYO BERA BEYAZ BFREN BIENY BIGCH BIGEN BIMAS BINBN BINHO BIOEN BIZIM BJKAS BLCYT BMSCH BMSTL BNTAS BOBET BORLS BORSK BOSSA BRISA BRKO BRKSN BRKVY BRLSM BRMEN BRSAN BRYAT BSOKE BTCIM BUCIM BULGS BURCE BURVA BVSAN BYDNR CANTE CASA CATES CCOLA CELHA CEMAS CEMTS CEMZY CEOEM CGCAM CIMSA CLEBI CMBTN CMENT CONSE COSMO CRDFA CRFSA CUSAN CVKMD CWENE DAGHL DAGI DAPGM DARDL DENGE DERHL DERIM DESA DESPC DEVA DGATE DGGYO DGNMO DIRIT DITAS DJIST DMRGD DMSAS DNISI DOAS DOBUR DOCO DOFER DOGUB DOHOL DOKTA DSTKF DURDO DURKN DYOBY DZGYO EBEBK ECILC ECZYT EDATA EDIP EFORC EGEEN EGEGY EGEPO EGGUB EGPRO EGSER EKGYO EKIZ EKOS EKSUN ELITE EMKEL EMNIS ENDAE ENERY ENJSA ENKAI ENSRI ENTRA EPLAS ERBOS ERCB EREGL ERSU ESCAR ESCOM ESEN ETILR ETYAT EUHOL EUKYO EUPWR EUREN EUYO EYGYO FADE FENER FLAP FMIZP FONET FORMT FORTE FRIGO FROTO FZLGY GARAN GARFA GEDIK GEDZA GENIL GENTS GEREL GESAN GIPTA GLBMD GLCVY GLRMK GLRYH GLYHO GMSSPT GMTAS GOKNR GOLTS GOODY GOZDE GRNYO GRSEL GRTHO GRTRK GSDDE GSDHO GSRAY GUBRF GUNDG GWIND GZNMI HALKB HATEK HATSN HDFGS HEDEF HEKTS HKTM HLGYO HOROZ HRKET HTTBT HUBVC HUNER HURGZ ICBCT ICUGS IDGYO IEYHO IHAAS IHEVA IHGZT IHLAS IHLGM IHYAY IMASM INDES INFO INGRM INTEK INTEM INVEO INVES IPEKE ISATR ISBIR ISBTR ISCTR ISDMR ISFIN ISGSY ISGYO ISKPL ISKUR ISMEN ISSEN ISYAT IZENR IZFAS IZINV IZMDC JANTS KAPLM KAREL KARSN KARTN KARYE KATMR KAYSE KBORU KCAER KCHOL KENT KERVN KERVT KFEIN KGYO KIMMR KLGYO KLKIM KLMSN KLNMA KLRHO KLSER KLSYN KLYPV KMPUR KNFRT KOCMT KONKA KONTR KONYA KOPOL KORDS KOTON KOZAA KOZAL KRDMA KRDMB KRDMD KRGYO KRONT KRPLS KRSTL KRTEK KRVGD KSTUR KTLEV KTSKR KUTPO KUVVA KUYAS KZBGY KZGYO LIDER LIDFA LILAK LINK LKMNH LMKDC LOGO LRSHO LUKSK LYDHO LYDYE MAALT MACKO MAGEN MAKIM MAKTK MANAS MARBL MARKA MARTI MAVI MEDTR MEGAP MEGMT MEKAG MEPET MERCN MERIT MERKO METRO METUR MGROS MHRGY MIATK MIPAZ MMCAS MNDRS MNDTR MOBTL MOGAN MOPAS MPARK MRGYO MRSHL MSGYO MTRKS MTRYO MZHLD NATEN NETAS NIBAS NTGAZ NTHOL NUGYO NUHCM OBAMS OBASE ODAS ODINE OFSYM ONCSM ONRYT ORCAY ORGE ORMA OSMEN OSTIM OTKAR OTTO OYAKC OYAYO OYLUM OYYAT OZATD OZGYO OZKGY OZRDN OZSUB OZYSR PAGYO PAMEL PAPIL PARSN PASEU PATEK PCILT PEGYO PEHOL PEKGY PENGD PENTA PETKM PETUN PGSUS PINSU PKART PKENT PLDSPT PLTSPT PLTUR PNLSN PNSUT POLHO POLTK PRDGS PRKAB PRKME PRZMA PSDTC PSGYO QNBFK QNBTR QUAGR RALYH RAYSG REEDR RGYAS RNPOL RODRG ROYAL RTALB RUBNS RYGYO RYSAS SAFKR SAHOL SAMAT SANEL SANFM SANKO SARKY SASA SAYAS SDTTR SEGMN SEGYO SEKFK SEKUR SELEC SELGD SELVA SERNT SEYKM SILVR SISE SKBNK SKTAS SKYLP SKYMD SMART SMRTG SMRVA SNGYO SNICA SNKRN SNPAM SODSN SOKE SOKM SONME SRVGY SUMAS SUNTK SURGY SUWEN TABGD TARKM TATEN TATGD TAVHL TBORG TCELL TCKRC TDGYO TEKTU TERA TETMT TEZOL TGSAS THYAO TKFEN TKNSA TLMAN TMPOL TMSN TNZTP TOASO TRCAS TRGYO TRILC TSGYO TSKB TSPOR TTKOM TTRAK TUCLK TUKAS TUPRS TUREX TURGG TURSG UFUK ULAS ULKER ULUFA ULUSE ULUUN UMPAS UNLU USAK UZERB VAKBN VAKFN VAKKO VANGD VBTYZ VERTU VERUS VESBE VESTL VKFYO VKGYO VKING VRGYO VSNMD YAPRK YATAS YAYLA YBTAS YEOTK YESIL YGGYO YGYO YIGIT YKBNK YKSLN YONGA YUNSA YYAPI YYLGD ZEDUR ZOREN ZRGYO`.split(' ').filter(Boolean);
const PAGE_BIST = (() => { try { const m = readFileSync(new URL('./page.html', import.meta.url), 'utf8').match(/const BIST = '([^']*)'/); return m ? m[1].split(/\s+/).filter(Boolean) : []; } catch (e) { return []; } })();
export const BIST = [...new Set([...ULUDAG, ...PAGE_BIST])].filter(k => k !== 'XU100');
const ENDEKS = ['XU100', 'XU030', 'XBANK'];

/* ---------------- piyasa ayarları (Borsa ve Kripto birbirinden bağımsız) ---------------- */
export const CFG = {
  borsa: { tz: 3, tfs: ['G', '3G', '5G', 'H', '2H', 'A', '3A', '6A', '12A'], ana: ['H', '2H', 'A', '3A', '6A'], lrcTfs: ['G', 'H'], tsiTfs: ['G', 'H', 'A'],
    aktif: ['luc', 'psar', 'fast', 'mod'], derin: -70 },
  kripto: { tz: 0, tfs: ['G', '3G', '5G', 'H', '2H', 'A', '3A', '6A'], ana: ['H', '2H', 'A', '3A', '6A'], lrcTfs: ['G', 'H'], tsiTfs: ['G', 'H', 'A'],
    aktif: ['slow', 'lin'], derin: -85 },
  makro: { tz: 0, tfs: ['G', '3G', '5G', 'H', '2H', 'A', '3A', '6A', '12A'], ana: ['H', '2H', 'A', '3A', '6A'], lrcTfs: ['G', 'H'], tsiTfs: ['G', 'H', 'A'],
    aktif: ['slow', 'lin'], derin: -60 },
};

/* ---------------- veri çekme ---------------- */
async function getJson(url, tries = 3) {
  let last;
  for (let k = 0; k < tries; k++) {
    try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); if (r.ok) return await r.json(); last = new Error(r.status + ' ' + url.slice(0, 80)); if (r.status === 429 || r.status === 418) await sleep(4000 * (k + 1)); }
    catch (e) { last = e; }
    await sleep(700 * (k + 1));
  }
  throw last;
}
export async function yahoo(sym, adj = true) {
  for (const host of ['query1', 'query2']) {
    try {
      const j = await getJson(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=946684800&period2=${Math.floor(Date.now() / 1000)}&interval=1d&includePrePost=false`, 2);
      const q = j.chart && j.chart.result && j.chart.result[0]; if (!q || !q.timestamp) return null;
      const z = q.indicators.quote[0], d = { t: [], o: [], h: [], l: [], c: [], v: [] }, seen = new Set();
      for (let k = 0; k < q.timestamp.length; k++) {
        const o = z.open[k], h = z.high[k], l = z.low[k], c = z.close[k];
        if ([o, h, l, c].some(v => v == null || !isFinite(v) || v <= 0)) continue;
        const t = q.timestamp[k] * 1000, dk = Math.floor((t + 108e5) / 864e5);
        if (seen.has(dk) && d.t.length) for (const a of ['t', 'o', 'h', 'l', 'c', 'v']) d[a].pop();
        seen.add(dk);
        d.t.push(t); d.o.push(o); d.h.push(Math.max(h, o, c)); d.l.push(Math.min(l, o, c)); d.c.push(c); d.v.push(z.volume[k] || 0);
      }
      if (d.t.length > 20) { const g = []; for (let k = d.t.length - 20; k < d.t.length; k++) g.push(d.t[k] - d.t[k - 1]); g.sort((a, b) => a - b); if (g[10] > 4 * 864e5) { console.warn('günlük değil:', sym); continue; } }
      return d.c.length ? (adj ? adjustSplits(d) : d) : null;
    } catch (e) {}
  }
  return null;
}
const BN = ['https://data-api.binance.vision', 'https://api.binance.com', 'https://api1.binance.com', 'https://api3.binance.com'];
let bnBase = null;
async function bn(path) {
  for (const b of bnBase ? [bnBase] : BN) { try { const j = await getJson(b + path, 2); bnBase = b; return j; } catch (e) {} }
  throw new Error('Binance erişilemedi: ' + path);
}
export async function bnDaily(sym) {
  const d = { t: [], o: [], h: [], l: [], c: [], v: [] }; let start = 0;
  for (let p = 0; p < 8; p++) {
    const k = await bn(`/api/v3/klines?symbol=${sym}&interval=1d&limit=1000&startTime=${start}`);
    if (!Array.isArray(k) || !k.length) break;
    for (const r of k) { d.t.push(r[0]); d.o.push(+r[1]); d.h.push(+r[2]); d.l.push(+r[3]); d.c.push(+r[4]); d.v.push(+r[7]); }
    if (k.length < 1000) break; start = k[k.length - 1][0] + 1;
  }
  return d.c.length ? d : null;
}
// Vadeli (Binance USDⓈ-M perpetual) listesi: Binance fapi GitHub sunucularından 451 verdiği için CoinGecko'dan alınır.
async function futList() {
  try {
    const j = await getJson('https://api.coingecko.com/api/v3/derivatives/exchanges/binance_futures?include_tickers=unexpired', 3);
    const L = (j.tickers || []).filter(t => /^[A-Z0-9]+USDT$/.test(t.symbol || '') && !/(quarter|futures)/i.test(t.contract_type || '')).map(t => t.symbol);
    console.log('vadeli liste:', L.length); return [...new Set(L)];
  } catch (e) { console.warn('vadeli liste alınamadı:', e.message); return []; }
}
const stripK = b => { const m = b.match(/^(1000000|1000|1M)(.+)$/); return m ? [m[2], m[1] === '1000' ? 1000 : 1e6] : [b, 1]; };
// Yalnız vadelide olan coinlerin günlük mumları: Gate.io USDT vadeli (Binance vadeli fiyatıyla aynı coin, farklı borsa)
export async function gateDaily(base) {
  const [b2, k] = stripK(base);
  for (const [c, mult] of [[base, 1], ...(b2 !== base ? [[b2, k]] : [])]) {
    try {
      const j = await getJson(`https://api.gateio.ws/api/v4/futures/usdt/candlesticks?contract=${c}_USDT&interval=1d&limit=2000`, 2);
      if (!Array.isArray(j) || !j.length) continue; const d = { t: [], o: [], h: [], l: [], c: [], v: [] };
      for (const r of j) { const o = +r.o * mult, h = +r.h * mult, l = +r.l * mult, cl = +r.c * mult; if (!(o > 0 && cl > 0)) continue; d.t.push(r.t * 1000); d.o.push(o); d.h.push(Math.max(h, o, cl)); d.l.push(Math.min(l, o, cl)); d.c.push(cl); d.v.push(+r.sum || 0); }
      if (d.c.length) return d;
    } catch (e) {}
  }
  return null;
}
export async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; } } })); return out; }

// fiyatı başka bir seriye böl (BIST$ = TL / USDTRY, coin/BTC)
function ratio(d, base) {
  const m = new Map(); base.t.forEach((t, i) => m.set(Math.floor((t + 108e5) / 864e5), base.c[i]));
  const o = { t: [], o: [], h: [], l: [], c: [], v: [] };
  d.t.forEach((t, i) => { const b = m.get(Math.floor((t + 108e5) / 864e5)); if (!b) return; o.t.push(t); o.o.push(d.o[i] / b); o.h.push(d.h[i] / b); o.l.push(d.l[i] / b); o.c.push(d.c[i] / b); o.v.push(0); });
  return o;
}

/* ---------------- sinyaller ---------------- */
export const SIG = {
  alt_yana: 'Alttan yana atan SAR', ust_yana: 'Üstten yana atan SAR', tek: 'TEK SAR', birlesme: 'SAR birleşmesi', igne: 'SAR\'a iğne',
  direnc_asildi: 'Direnç SAR\'ı aşıldı', destek_kayip: 'Destek SAR\'ı kaybedildi', cakisma: '3A+6A SAR çakışması', dip6a: '6 aylık SAR yakın',
  aylik_tepki: 'Aylık SAR tepki adayı', trend_bozuk: "Günlük SAR'lar üstte", lrc_alt: 'LRC alt bandın altı', lrc_pahali: 'LRC 2 katı (pahalı)',
  kes_yesil: 'Yeşil kesişme', kes_turuncu: 'Turuncu kesişme', kes_ideal: 'İdeal kesişme', kes_risk: 'Riskli kesişme', kes_usd: 'Dolar bazlı kesişme',
  kes_btc: 'BTC paritesinde kesişme', igneli: 'İğneli temas (destek)', h_tukendi: 'Haftalık SAR desteği tükendi', lrc_ust: 'Haftalık LRC üst bandının üstü', kes_teyitli: 'Teyitli kesişme', med_ust: 'Haftalık medyan üstünde', med_alt: 'Haftalık medyan altında', med_fark: 'Medyan–ortalama farkı %10+', med_test: 'Haftalık medyana yakın', tsi_yesil: 'Linear TSI yeşil (G+H)', derin: 'Derin düşüş',
};
const POS = ['igneli', 'kes_teyitli', 'med_ust', 'alt_yana', 'tek', 'direnc_asildi', 'cakisma', 'dip6a', 'aylik_tepki', 'kes_ideal', 'tsi_yesil'];
const NEG = ['h_tukendi', 'lrc_ust', 'med_alt', 'med_fark', 'ust_yana', 'destek_kayip', 'trend_bozuk', 'lrc_pahali', 'kes_risk'];

function clusters(levels, price) {
  // aynı taraftaki seviyeler: %3 içinde en az 3 SAR → küme
  const out = [];
  for (const side of ['alt', 'ust']) {
    const L = levels.filter(x => x.side === side).sort((a, b) => a.v - b.v);
    for (let i = 0; i < L.length; i++) {
      let j = i; while (j + 1 < L.length && L[j + 1].v <= L[i].v * 1.03) j++;
      if (j - i + 1 >= 3) { const g = L.slice(i, j + 1); out.push({ side, lo: g[0].v, hi: g[g.length - 1].v, n: g.length, tfs: [...new Set(g.map(x => x.tf))], dist: +((g[0].v / price - 1) * 100).toFixed(2) }); i = j; }
    }
  }
  return out;
}

export function signals(a, cfg, extra = {}) {
  const s = new Set(), act = cfg.aktif, P = a.price;
  const each = (tfs, fn) => { for (const tf of tfs) { const r = a.tf[tf]; if (!r) continue; for (const k of act) { const x = r.s[k]; if (x) fn(x, tf, k, r); } } };
  each(cfg.ana, x => { if (x.flatRecent && x.side === 'alt') s.add('alt_yana'); if (x.flatRecent && x.side === 'ust') s.add('ust_yana'); if (x.igne) s.add('igne');
    if (x.flipped && x.side === 'alt') s.add('direnc_asildi'); if (x.flipped && x.side === 'ust') s.add('destek_kayip'); });
  each(cfg.tfs, x => { if (x.tek) s.add('tek'); });
  for (const tf of cfg.tfs) if (a.tf[tf] && a.tf[tf].birlesme) s.add('birlesme');
  const levels = []; each(cfg.tfs.filter(t => t !== 'G'), (x, tf, k) => levels.push({ ...x, tf, k }));
  a.kume = clusters(levels, P);
  if (a.kume.some(k => k.side === 'alt' && k.tfs.includes('3A') && k.tfs.includes('6A') && k.dist > -25)) s.add('cakisma');
  each(['6A'], x => { if (x.side === 'alt' && x.dist > -5) s.add('dip6a'); });
  // Aylık SAR tepki adayı: yukarıdan inip fiyata yaklaşmış aylık SAR'lar, en az 3'ü günlük 21 EMA'nın altında
  const m = a.tf.A; if (m) { const up = act.concat('ort').map(k => m.s[k]).filter(x => x && x.side === 'ust' && x.dist < 25); if (up.length >= 3 && up.filter(x => x.v < a.ema21g).length >= 3) s.add('aylik_tepki'); }
  const g = a.tf.G; if (g && act.every(k => g.s[k] && g.s[k].side === 'ust')) s.add('trend_bozuk');
  const L = a.lrc.G || {}, LH = a.lrc.H || {};
  if (L.konum === 'alt' || LH.konum === 'alt') s.add('lrc_alt');
  if (!LH.bozuk && LH.ortaKat >= 2) s.add('lrc_pahali');
  const kes = L.kesisme || [], lastK = kes[kes.length - 1];
  if (lastK && lastK.ago <= 20) s.add(lastK.tip === 'yesil' ? 'kes_yesil' : 'kes_turuncu');
  const yor = [...(L.yorum || []), ...(LH.yorum || [])];
  if (lastK && lastK.ago <= 30 && yor.includes('ideal')) s.add('kes_ideal');
  if (lastK && lastK.ago <= 30 && yor.some(y => ['tehlikeli', 'arka_arkaya', 'coklu', 'yeni_bant', 'kacti'].includes(y))) s.add('kes_risk');
  if (extra.kesUsd) s.add('kes_usd'); if (extra.kesBtc) s.add('kes_btc');
  if (a.tsi.G && a.tsi.H && a.tsi.G.renk === 'yesil' && a.tsi.H.renk === 'yesil') s.add('tsi_yesil');
  if (LH.konum === 'ust') s.add('lrc_ust');
  each(cfg.ana.filter(t => t !== 'G'), x => { if (x.igneli) s.add('igneli'); });
  { const w = a.tf.H; if (w) { const t = act.filter(k => w.s[k] && w.s[k].flipped && w.s[k].side === 'ust' && !w.s[k].igneli).length; if (t >= 2) s.add('h_tukendi'); } }
  if (s.has('kes_turuncu') || s.has('kes_ideal')) { if (s.has('tsi_yesil') && (extra.kesUsd || extra.kesBtc || cfg === CFG.makro)) s.add('kes_teyitli'); }
  const MH = a.med && a.med.H; if (MH) { s.add(MH.ust ? 'med_ust' : 'med_alt'); if (Math.abs(MH.fark) >= 10) s.add('med_fark'); if (Math.abs(MH.dist) <= 2) s.add('med_test'); }
  if (L.dusus != null && L.dusus <= cfg.derin) s.add('derin');
  const sig = [...s], puan = sig.filter(x => POS.includes(x)).length - sig.filter(x => NEG.includes(x)).length;
  return { sig, durum: puan >= 2 ? 'olumlu' : puan <= -2 ? 'olumsuz' : 'notr', puan };
}

// Sayfaya giden sade satır (yalnız o piyasanın aktif SAR'ları + SAR Ort.)
function compact(a, cfg) {
  const keep = new Set([...cfg.aktif, 'ort']);
  for (const tf of Object.keys(a.tf)) {
    const r = a.tf[tf]; delete r.bars; delete r.ema5; delete r.ema21; if (!r.birlesme) delete r.birlesme;
    for (const k of Object.keys(r.s)) { if (!keep.has(k)) { delete r.s[k]; continue; } const x = r.s[k]; for (const f of Object.keys(x)) if (x[f] === false || x[f] === null || (f === 'flat' && x[f] === 0) || (f === 'af') || (f === 'prev' && !x.flipped)) delete x[f]; }
  }
  return a;
}

/* ---------------- sinyal günlüğü ---------------- */
function logUpdate(log, market, rows, day) {
  const L = (log[market] ||= { e: [] }), price = new Map(rows.map(r => [r.k, r.price]));
  const recent = new Set(L.e.filter(e => day - e.d < 10).map(e => e.s + '|' + e.k));
  for (const r of rows) for (const k of r.sig) if (!recent.has(r.k + '|' + k)) L.e.push({ d: day, s: r.k, k, p: r.price });
  for (const e of L.e) { const p = price.get(e.s); if (!p) continue; const age = day - e.d;
    if (e.r10 == null && age >= 10) e.r10 = +((p / e.p - 1) * 100).toFixed(2);
    if (e.r30 == null && age >= 30) e.r30 = +((p / e.p - 1) * 100).toFixed(2); }
  L.e = L.e.filter(e => day - e.d <= 400);
  const st = {};
  for (const k of Object.keys(SIG)) { const x = L.e.filter(e => e.k === k), m10 = x.filter(e => e.r10 != null), m30 = x.filter(e => e.r30 != null);
    const f = arr => (arr.length ? { n: arr.length, ort: +(arr.reduce((s, e) => s + e.v, 0) / arr.length).toFixed(2), kaz: Math.round(arr.filter(e => e.v > 0).length / arr.length * 100) } : null);
    st[k] = { toplam: x.length, g10: f(m10.map(e => ({ v: e.r10 }))), g30: f(m30.map(e => ({ v: e.r30 }))) }; }
  return st;
}

/* ---------------- çalıştır ---------------- */
async function runBorsa() {
  const list = opt('list') ? String(opt('list')).split(',') : BIST, cfg = CFG.borsa;
  const usd = await yahoo('USDTRY=X');
  const idx = await pool(ENDEKS, 3, s => yahoo(s + '.IS'));
  const piyasa = {};
  ENDEKS.forEach((s, i) => { if (idx[i]) { const a = analyze(idx[i], cfg); piyasa[s] = { ...compact(a, cfg), ...signals(a, cfg) }; } });
  let ok = 0;
  const rows = (await pool(list, 6, async kod => {
    const d = await yahoo(kod + '.IS'); if (!d || d.c.length < 60 || Date.now() - d.t[d.t.length - 1] > 10 * 864e5) return null; ok++;
    const a = compact(analyze(d, cfg), cfg);
    let kesUsd = false; if (usd) { const u = lrc(ratio(d, usd)); const k = (u.kesisme || []).at(-1); kesUsd = !!(k && k.ago <= 20); a.usdKes = k || null; }
    const s = signals(a, cfg, { kesUsd });
    if (ok % 50 === 0) console.log('borsa', ok);
    return { k: kod, zirve: zirveOf(d), ...a, ...s };
  })).filter(Boolean);
  return { kind: 'sar', piyasa: 'borsa', generated: Date.now(), piyasaOzet: piyasa, rows };
}
// Zirveden düşüş (ULUDAĞ 68·95·99,7 kuralı): ATH = Binance'teki tüm geçmişin en yükseği; dip = ATH'den sonraki en düşük.
function zirveOf(d) {
  let hi = -Infinity, hiI = 0; for (let i = 0; i < d.h.length; i++) if (d.h[i] > hi) { hi = d.h[i]; hiI = i; }
  let lo = Infinity, loI = hiI; for (let i = hiI; i < d.l.length; i++) if (d.l[i] < lo) { lo = d.l[i]; loI = i; }
  const c = d.c[d.c.length - 1], r2 = v => +v.toFixed(2), n = d.c.length - 1;
  return { ath: +hi.toPrecision(6), athT: d.t[hiI], dip: +lo.toPrecision(6), dipT: d.t[loI], dd: r2((1 - c / hi) * 100), mdd: r2((1 - lo / hi) * 100), rb: r2((c / lo - 1) * 100), athAgo: n - hiI, dipAgo: n - loI, ilk: d.t[0] };
}
async function runKripto() {
  const cfg = CFG.kripto; let list; const bad = /^(USDC|FDUSD|TUSD|BUSD|DAI|USDP|PAX|EUR|EURI|TRY|GBP|AEUR|USDE|USDS|USDD|PYUSD|U|BFUSD|XUSD|USD1|RLUSD|PAXG|WBTC|WBETH)USDT$|(UP|DOWN|BULL|BEAR)USDT$/;
  if (opt('list')) list = String(opt('list')).split(',');
  else {
    const t = await bn('/api/v3/ticker/24hr');
    list = t.filter(x => x.symbol.endsWith('USDT') && !bad.test(x.symbol) && +x.quoteVolume > 0 && +x.lastPrice > 0)
      .sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, +opt('top', 2000)).map(x => x.symbol);
  }
  // Vadeli: spotta da olanlar işaretlenir; yalnız vadelide olanlar Gate.io mumlarıyla eklenir
  const fut = opt('list') ? [] : await futList(), spotSet = new Set(list), futOf = new Set(), futOnly = [];
  // Binance vadelide hisse/emtia/ETF kontratları da var (AAPL, XAU, TSLA…): yalnız vadeli olanlardan sadece CoinGecko kripto listesinde (data/arz.json) bulunanlar alınır
  let cg = null; try { cg = JSON.parse(readFileSync('data/arz.json', 'utf8')).coins; } catch (e) {}
  for (const f of fut) { const b = f.replace(/USDT$/, ''), [b2] = stripK(b); if (spotSet.has(f)) futOf.add(f); else if (spotSet.has(b2 + 'USDT')) futOf.add(b2 + 'USDT'); else if (!bad.test(f) && (!cg || cg[b2] || cg[b])) futOnly.push(f); }
  console.log('spot', list.length, '· spot+vadeli', futOf.size, '· yalnız vadeli', futOnly.length);
  const btc = await bnDaily('BTCUSDT'), eth = await bnDaily('ETHUSDT');
  const piyasa = {}; for (const [k, d] of [['BTCUSDT', btc], ['ETHUSDT', eth]]) if (d) { const a = analyze(d, cfg); piyasa[k] = { ...compact(a, cfg), ...signals(a, cfg) }; }
  let ok = 0;
  const isFut = new Set(futOnly), jobs = [...list, ...futOnly];
  const rows = (await pool(jobs, 6, async sym => {
    const d = sym === 'BTCUSDT' ? btc : sym === 'ETHUSDT' ? eth : isFut.has(sym) ? await gateDaily(sym.replace(/USDT$/, '')) : await bnDaily(sym); if (!d || d.c.length < 60 || Date.now() - d.t[d.t.length - 1] > 4 * 864e5) return null; ok++;
    const a = compact(analyze(d, cfg), cfg);
    let kesBtc = false;
    if (btc && sym !== 'BTCUSDT') { const r = lrc(ratio(d, btc)); const k = (r.kesisme || []).at(-1); a.btcKes = k || null; kesBtc = !!(k && k.ago <= 20); }
    if (eth && sym !== 'ETHUSDT' && sym !== 'BTCUSDT') { const r = lrc(ratio(d, eth)); a.ethKes = (r.kesisme || []).at(-1) || null; }
    const s = signals(a, cfg, { kesBtc });
    if (ok % 50 === 0) console.log('kripto', ok);
    const zirve = zirveOf(d);
    return { k: sym.replace(/USDT$/, ''), zirve, pz: isFut.has(sym) ? 'v' : futOf.has(sym) ? 'sv' : 's', ...(isFut.has(sym) ? { src: 'gate' } : {}), ...a, ...s };
  })).filter(Boolean);
  return { kind: 'sar', piyasa: 'kripto', generated: Date.now(), piyasaOzet: piyasa, rows };
}

async function runMakro() {
  const cfg = CFG.makro, syms = [...new Set(MAKRO.flatMap(([, , , def]) => makroSyms(def)))];
  const got = await pool(syms, 4, s => yahoo(s, false)), S = {}; syms.forEach((s, i) => { if (got[i]) S[s] = got[i]; });
  const rows = [];
  for (const [k, ad, grp, def] of MAKRO) {
    const d = makroBuild(def, S); if (!d || d.c.length < 60 || Date.now() - d.t[d.t.length - 1] > 10 * 864e5) { console.warn('makro veri yok:', k); continue; }
    const a = compact(analyze(d, cfg), cfg); rows.push({ k, ad, grp, def, ...a, ...signals(a, cfg) });
  }
  const oz = {}; for (const r of rows) if (['DXY', 'US10Y', 'ALTIN'].includes(r.k)) oz[r.k] = r;
  return { kind: 'sar', piyasa: 'makro', generated: Date.now(), piyasaOzet: oz, rows, vix: vixBlock(S) };
}

// VIX/enstrüman paritesi (ULUDAĞ, Eyl–Ara 2026 paylaşımları): VIX/X paritesinde LRC kesişmesi varsa X'in VIX'e ezilme riski artar.
// Kesişmenin zaman dilimi ne kadar büyükse etki o kadar büyük; etki en erken 25, en geç 75 gün sonra (son örnek 68).
// bek: paylaşımdaki beklenti — neg: en çok etkilenir, az: az etkilenir, poz: VIX çıkışında olumlu.
const VIXT = [['GUMUS', 'neg'], ['PLATIN', 'neg'], ['NASDAQ100', 'neg'], ['ETH', 'neg'], ['BTC', 'neg'], ['WTI', 'neg'], ['BRENT', 'neg'], ['AUDUSD', 'neg'],
  ['SP500', '-'], ['DOW', '-'], ['DAX', '-'], ['NIKKEI', '-'], ['BAKIR', '-'], ['PALADYUM', '-'], ['EURUSD', '-'], ['GBPUSD', '-'],
  ['ALTIN', 'az'], ['BIST100USD', 'az'], ['DXY', 'poz'], ['ALTINGUMUS', 'poz'], ['BAKIRALTIN', '-'], ['USDJPY', '-']];
const VADI = { GUMUS: 'Gümüş', PLATIN: 'Platin', NASDAQ100: 'Nasdaq 100', ETH: 'Ethereum', BTC: 'Bitcoin', WTI: 'WTI petrol', BRENT: 'Brent', AUDUSD: 'AUD/USD', SP500: 'S&P 500', DOW: 'Dow', DAX: 'DAX', NIKKEI: 'Nikkei', BAKIR: 'Bakır', PALADYUM: 'Paladyum', EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', ALTIN: 'Altın', BIST100USD: 'BIST 100 ($)', DXY: 'DXY', ALTINGUMUS: 'Altın/Gümüş', BAKIRALTIN: 'Bakır/Altın', USDJPY: 'USD/JPY' };
// Telegram: yeni VIX/X kesişmesi ve 25. gün (etki penceresi başlangıcı). Durum data/vix_durum.json'da; TG_TOKEN/TG_CHAT yoksa yalnız durumu yazar.
async function vixNotify(j) {
  const f = 'data/vix_durum.json', st = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { goruldu: {} }, ilk = !Object.keys(st.goruldu).length, day = Math.floor(Date.now() / 864e5), L = [];
  for (const r of j.vix.rows) for (const [tf, X, ad, bar] of [['G', r.G, 'günlük', 'gün'], ['H', r.H, 'haftalık', 'hafta']]) {
    const e = X && X.kes; if (!e) continue; const gun = tf === 'G' ? e.ago : e.ago * 7, key = `${r.k}:${tf}:${day - gun}`, ad2 = VADI[r.k] || r.k;
    const pencere = tf === 'G' ? e.ago >= 25 && e.ago <= 75 : gun <= 75;
    if (!st.goruldu[key] && gun <= 75) { st.goruldu[key] = { yeni: day }; if (!ilk) L.push(`⚠️ VIX/${ad2} ${ad} kesişme (${e.ago} ${bar} önce${e.teyit ? ', teyitli' : ''}) → ${ad2} için VIX baskısı riski. Etki penceresi: kesişmeden 25–75 gün sonra.`); }
    if (tf === 'G' && pencere && st.goruldu[key] && !st.goruldu[key].p) { st.goruldu[key].p = day; if (!ilk) L.push(`⏳ VIX/${ad2} günlük kesişmenin ${e.ago}. günü: etki penceresine girildi (25–75 gün; son örnek 68. gün).`); }
  }
  for (const k of Object.keys(st.goruldu)) if (day - +k.split(':')[2] > 200) delete st.goruldu[k];
  const vx = j.rows.find(r => r.k === 'VIX'), seviye = vx ? (vx.price <= 15 ? 'dusuk' : vx.price >= 50 ? 'yuksek' : 'orta') : null;
  if (vx && st.seviye && seviye !== st.seviye && seviye !== 'orta') L.push(seviye === 'dusuk' ? `🔔 VIX ${vx.price} — 14–15 bölgesi: SAR'lar üstte toplanıyor, çekim kuvveti → VIX'te sert yükseliş riski (risk varlıkları için olumsuz).` : `🔔 VIX ${vx.price} — 50–55 ortak direnç bölgesi: buraya kadar düşenler alım fırsatı olabilir (ULUDAĞ yorumu).`);
  if (seviye) st.seviye = seviye;
  writeFileSync(f, JSON.stringify(st));
  const tok = process.env.TG_TOKEN, chat = process.env.TG_CHAT;
  if (ilk) console.log('vix: ilk çalışma, durum kaydedildi (mesaj yok)');
  if (!L.length || !tok || !chat) { console.log('vix uyarı:', L.length); return; }
  const msg = `📉 VIX parite uyarıları\n\n${L.join('\n\n')}\n\nhatofinancial.netlify.app/makro.html · Kişisel proje, yatırım tavsiyesi değildir.`;
  try { await fetch(`https://api.telegram.org/bot${tok}/sendMessage`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: msg, disable_web_page_preview: true }) }); console.log('vix telegram gönderildi', L.length); } catch (e) { console.warn('telegram hata', e.message); }
}
function vixBlock(S) {
  const vix = S['^VIX']; if (!vix) return null; const out = [];
  const son = L => { if (!L || L.yok) return null; const e = (L.kesisme || []).at(-1); return { konum: L.konum, kes: e ? { tip: e.tip, ago: e.ago, teyit: !!e.teyit } : null }; };
  for (const [k, bek] of VIXT) {
    const m = MAKRO.find(x => x[0] === k); if (!m) continue; const d = makroBuild(m[3], S); if (!d || d.c.length < 320) continue;
    const r = ratio(vix, d); if (r.c.length < 320) continue;
    let G = null, H = null; try { G = son(lrc(r)); } catch (e) {} try { H = son(lrc(resample(r, 'H'))); } catch (e) {}
    out.push({ k, ad: m[1], bek, oran: +r.c.at(-1).toPrecision(4), G, H });
  }
  return { generated: Date.now(), rows: out };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  mkdirSync('data', { recursive: true });
  const only = opt('only'), day = Math.floor(Date.now() / 864e5);
  const log = existsSync('data/sar_log.json') ? JSON.parse(readFileSync('data/sar_log.json', 'utf8')) : {};
  for (const m of ['borsa', 'kripto', 'makro']) {
    if (only && only !== m) continue;
    try {
      const j = m === 'borsa' ? await runBorsa() : m === 'kripto' ? await runKripto() : await runMakro();
      if (!j.rows.length) { console.error(m + ': veri gelmedi, dosya değiştirilmedi'); continue; }
      if (!opt('list')) j.stats = logUpdate(log, m, j.rows, day);
      writeFileSync(`data/sar_${m}.json`, JSON.stringify(j));
      if (m === 'makro' && j.vix && !opt('list')) await vixNotify(j);
      console.log(m, j.rows.length, 'satır');
    } catch (e) { console.error(m + ' hata:', e.message); }
  }
  if (!opt('list')) writeFileSync('data/sar_log.json', JSON.stringify(log));
  if (!opt('list')) puanGecmis(only, day);
}
// Kokpit için puan geçmişi: her piyasa, gün başına sembol → SAR puanı (son 90 gün). data/puan_gecmis.json
function puanGecmis(only, day) {
  const f = 'data/puan_gecmis.json', H = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  for (const m of ['borsa', 'kripto', 'makro']) {
    if (only && only !== m) continue; let j; try { j = JSON.parse(readFileSync(`data/sar_${m}.json`, 'utf8')); } catch (e) { continue; }
    const h = H[m] ||= { days: [], rows: {} };
    if (h.days.at(-1) !== day) { h.days.push(day); for (const k in h.rows) h.rows[k].push(null); }
    const i = h.days.length - 1;
    for (const r of j.rows) { const a = h.rows[r.k] ||= Array(h.days.length).fill(null); while (a.length < h.days.length) a.push(null); a[i] = r.puan; }
    while (h.days.length > 90) { h.days.shift(); for (const k in h.rows) h.rows[k].shift(); }
    for (const k in h.rows) if (h.rows[k].every(v => v == null)) delete h.rows[k];
  }
  writeFileSync(f, JSON.stringify(H));
}
