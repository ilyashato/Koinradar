// Kayıt adımı: origin/main'deki güncel data/lab_tara.json'a yalnız bu çalışmada taranan piyasaların satırlarını yazar.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2] || '/tmp/lab_parca.json', 'utf8'));
const cur = existsSync('data/lab_tara.json') ? JSON.parse(readFileSync('data/lab_tara.json', 'utf8')) : { fee: 0.0006, rows: [] };
const rows = [...cur.rows.filter(r => !p.turs.includes(r.tur)), ...p.rows];
writeFileSync('data/lab_tara.json', JSON.stringify({ generated: Date.now(), fee: cur.fee ?? 0.0006, rows }));
console.log('birleştirildi', p.turs.join(','), p.rows.length, '→', rows.length);
