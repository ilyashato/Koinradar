// sar.html içine motoru (sar_engine.mjs) ve grafiği (sar_chart.js) gömer: node build_sar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const eng = readFileSync('sar_engine.mjs', 'utf8').replace(/^export /gm, '');
const chart = readFileSync('sar_chart.js', 'utf8');
let html = readFileSync('sar.html', 'utf8');
const A = '/*SAR-GOMULU-BASLA*/', B = '/*SAR-GOMULU-BITIR*/';
const block = `${A}\n${eng}\n${chart}\n${B}`;
if (html.includes(A)) html = html.slice(0, html.indexOf(A)) + block + html.slice(html.indexOf(B) + B.length);
else { const k = html.lastIndexOf('</script>'); html = html.slice(0, k) + block + '\n' + html.slice(k); }
writeFileSync('sar.html', html); console.log('ok', html.length);
// Makro sayfası: yalnız MAKRO listesi ve makroBuild gerekir ama motorun tamamını gömmek en basiti
let mk = readFileSync('makro.html', 'utf8');
mk = mk.slice(0, mk.indexOf(A)) + `${A}\n${eng}\n${B}` + mk.slice(mk.indexOf(B) + B.length);
writeFileSync('makro.html', mk); console.log('makro ok', mk.length);

// Kokpit: sinyal adları sar.html'deki SIG listesinden
{ const sh = readFileSync('sar.html', 'utf8'), i = sh.indexOf('const SIG = {'), j = sh.indexOf('\n};', i) + 3;
  let kp = readFileSync('kokpit.html', 'utf8'); const A2 = '/*SIG-BASLA*/', B2 = '/*SIG-BITIR*/';
  kp = kp.slice(0, kp.indexOf(A2)) + `${A2}\n${sh.slice(i, j)}\n${B2}` + kp.slice(kp.indexOf(B2) + B2.length);
  writeFileSync('kokpit.html', kp); console.log('kokpit ok', kp.length); }

// Strateji Lab: MAKRO listesi + makroBuild (motor) ve lab_motor.js
{ let lb = readFileSync('lab.html', 'utf8'); const lm = readFileSync('lab_motor.js', 'utf8').replace('/*LAB-MOTOR-BASLA*/', '').replace('/*LAB-MOTOR-BITIR*/', '');
  lb = lb.slice(0, lb.indexOf(A)) + `${A}\n${eng}\n${B}` + lb.slice(lb.indexOf(B) + B.length);
  const A3 = '/*LAB-MOTOR-BASLA*/', B3 = '/*LAB-MOTOR-BITIR*/';
  lb = lb.slice(0, lb.indexOf(A3)) + `${A3}\n${lm.trim()}\n${B3}` + lb.slice(lb.indexOf(B3) + B3.length);
  writeFileSync('lab.html', lb); console.log('lab ok', lb.length); }
