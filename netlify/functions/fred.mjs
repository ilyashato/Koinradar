// FRED (St. Louis Fed) seri aracısı: GitHub Actions sunucularından FRED'e erişim zaman aşımına düştüğü için.
// Yalnız aşağıdaki herkese açık seriler. Kullanım: /.netlify/functions/fred?id=BAMLH0A0HYM2
const IZIN = new Set(['BAMLH0A0HYM2', 'T10Y3M', 'T10Y2Y', 'NFCI', 'SAHMREALTIME']);
export default async (req) => {
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!IZIN.has(id)) return new Response('izin yok', { status: 400 });
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; hatofinancial/1.0)', accept: 'text/csv,*/*' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok) continue;
      const t = await r.text();
      if (!/^observation_date|^DATE/i.test(t)) continue;
      return new Response(t, { headers: { 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'public, max-age=3600', 'netlify-cdn-cache-control': 'public, s-maxage=3600, stale-while-revalidate=21600' } });
    } catch (e) {}
  }
  return new Response('FRED erişilemedi', { status: 502 });
};
