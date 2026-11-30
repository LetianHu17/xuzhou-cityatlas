const SERVICE_PREFIX = '/_AMapService';

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowed = new Set([env.SITE_ORIGIN, 'http://localhost:8765', 'http://127.0.0.1:8765'].filter(Boolean));
    const cors = allowed.has(origin) ? corsHeaders(origin) : {};

    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'xuzhou-cityatlas-amap-proxy' }, { headers: cors });
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (!url.pathname.startsWith(SERVICE_PREFIX)) {
      return new Response('Not Found', { status: 404, headers: cors });
    }

    if (!env.AMAP_SECURITY_JS_CODE) {
      return Response.json({ error: 'AMAP_SECURITY_JS_CODE not configured' }, { status: 500, headers: cors });
    }

    const upstreamPath = url.pathname.slice(SERVICE_PREFIX.length);
    let upstreamHost = 'https://restapi.amap.com';
    if (upstreamPath.startsWith('/v4/map/styles')) {
      upstreamHost = 'https://webapi.amap.com';
    }
    const target = new URL(upstreamPath + url.search, upstreamHost);
    target.searchParams.set('jscode', env.AMAP_SECURITY_JS_CODE);

    const resp = await fetch(target.toString(), {
      method: request.method,
      headers: { 'User-Agent': request.headers.get('User-Agent') || 'XuzhouCityAtlasProxy/1.0' }
    });

    const headers = new Headers(resp.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(resp.body, { status: resp.status, headers });
  }
};
