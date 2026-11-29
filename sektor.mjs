// BIST endeks üyelikleri (resmî Borsa İstanbul dosyası) → data/sektor.json
// Kaynak: https://www.borsaistanbul.com/datum/hisse_endeks_ds.csv
// Sütunlar: BILESEN KODU;BULTEN_ADI;ENDEKS KODU;ENDEKS ADI;ENDEKS INGILIZCE ADI;TARIH  (kod "AEFES.E" biçiminde)
import { writeFileSync } from 'node:fs';
const URLS = ['https://www.borsaistanbul.com/datum/hisse_endeks_ds.csv', 'https://borsaistanbul.com/datum/hisse_endeks_ds.csv'];
let buf = null;
for (const u of URLS) {
  for (let a = 0; a < 3 && !buf; a++) {
    try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 hatofinancial-sektor/1.0' } }); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); else console.log('HTTP', r.status, u); }
    catch (e) { console.log('hata', u, e.message); }
    if (!buf) await new Promise(r => setTimeout(r, 5000));
  }
  if (buf) break;
}
if (!buf) { console.error('dosya alınamadı'); process.exit(1); }
let txt = new TextDecoder('utf-8').decode(buf);
if (txt.includes('�')) txt = new TextDecoder('windows-1254').decode(buf);
const lines = txt.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
const hd = lines[0].split(';').map(s => s.trim().toUpperCase());
const iK = hd.indexOf('BILESEN KODU'), iE = hd.indexOf('ENDEKS KODU'), iA = hd.indexOf('ENDEKS ADI'), iT = hd.indexOf('TARIH');
if (iK < 0 || iE < 0) { console.error('başlık beklenmedik:', lines[0]); process.exit(1); }
const map = {}, ad = {}; let tarih = '';
for (const l of lines.slice(1)) {
  const c = l.split(';').map(s => s.trim()); const k = (c[iK] || '').replace(/\.[A-Z]+$/, ''), e = c[iE];
  if (!k || !e) continue; (map[k] ||= []).includes(e) || map[k].push(e); if (iA >= 0 && c[iA]) ad[e] = c[iA]; if (iT >= 0 && c[iT]) tarih = c[iT];
}
const n = Object.keys(map).length; if (n < 200) { console.error('çok az hisse:', n); process.exit(1); }
writeFileSync('data/sektor.json', JSON.stringify({ generated: new Date().toISOString(), tarih, kaynak: 'Borsa İstanbul hisse_endeks_ds.csv', ad, map }));
console.log('yazıldı:', n, 'hisse,', Object.keys(ad).length, 'endeks, tarih', tarih);
