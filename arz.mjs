// Coin arz verisi: CoinGecko /coins/markets → data/arz.json
// Piyasa değeri, FDV, dolaşımdaki / toplam / maksimum arz. Aynı sembol birden çok coinde varsa piyasa değeri en büyük olan alınır.
// İsteğe bağlı: CG_KEY (CoinGecko demo API anahtarı) secret'ı varsa kullanılır.
import { writeFileSync } from 'node:fs';
const PAGES = +(process.env.ARZ_PAGES || 6), KEY = process.env.CG_KEY || '';
const H = { accept: 'application/json', 'user-agent': 'hatofinancial-arz/1.0', ...(KEY ? { 'x-cg-demo-api-key': KEY } : {}) };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  for (let a = 0; a < 6; a++) {
    const r = await fetch(url, { headers: H });
    if (r.ok) return r.json();
    console.log('HTTP', r.status, url, '→ bekleniyor'); await sleep(r.status === 429 ? 65e3 : 10e3);
  }
  throw new Error('alınamadı: ' + url);
}
const B = 'https://api.coingecko.com/api/v3';
const out = {}; let n = 0;
for (let p = 1; p <= PAGES; p++) {
  const rows = await get(`${B}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}&sparkline=false`);
  for (const z of rows) {
    const s = String(z.symbol || '').toUpperCase(); if (!s || out[s]) continue;
    out[s] = { id: z.id, n: z.name, rk: z.market_cap_rank, p: z.current_price, mc: z.market_cap, fdv: z.fully_diluted_valuation, c: z.circulating_supply, t: z.total_supply, m: z.max_supply };
    n++;
  }
  console.log('sayfa', p, rows.length, 'satır'); if (rows.length < 250) break; await sleep(KEY ? 2500 : 13e3);
}
// Kontrat adresleri (Bubblemaps / explorer linkleri için)
const CH = { ethereum: 'eth', 'binance-smart-chain': 'bsc', solana: 'solana', base: 'base', tron: 'tron', 'avalanche': 'avalanche', 'polygon-pos': 'polygon', 'arbitrum-one': 'arbitrum', 'the-open-network': 'ton', sonic: 'sonic', aptos: 'aptos', hyperevm: 'hyperevm' };
try {
  await sleep(KEY ? 2500 : 13e3);
  const L = await get(`${B}/coins/list?include_platform=true`), byId = new Map(L.map(z => [z.id, z.platforms || {}]));
  for (const z of Object.values(out)) {
    const pl = byId.get(z.id) || {}, r = {};
    for (const [k, v] of Object.entries(pl)) if (CH[k] && v) r[CH[k]] = v;
    if (Object.keys(r).length) z.pl = r;
  }
} catch (e) { console.log('kontrat adresleri alınamadı'); }
let glob = null;
try { const g = await get(`${B}/global`); glob = { mc: g.data.total_market_cap.usd, btcPay: g.data.market_cap_percentage.btc }; } catch (e) { console.log('global alınamadı'); }
if (n < 100) { console.error('çok az coin geldi, dosya yazılmadı'); process.exit(1); }
writeFileSync('data/arz.json', JSON.stringify({ generated: new Date().toISOString(), kaynak: 'CoinGecko', global: glob, coins: out }));
console.log('yazıldı:', n, 'coin');
