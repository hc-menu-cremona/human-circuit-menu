const ids = new Set(['hub_open', 'hc_instagram', 'hype_instagram', 'hc_telegram']);
const path = '/api/hc-count';
const safe = (s) => new Response(null,{status:s, headers:{'Cache-Control':'no-store'}});
export async function onRequest({request,env}) {
  const url = new URL(request.url);
  if (url.pathname !== path || url.search || url.origin !== (env.HC_EVENT_ORIGIN || 'https://human-circuit-menu.pages.dev')) return safe(404);
  if (request.method !== 'POST') return safe(405);
  if (request.headers.get('Origin') !== url.origin) return safe(403);
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin') return safe(403);
  if (request.headers.get('Content-Type') !== 'text/plain;charset=UTF-8') return safe(415);
  if (!request.body) return safe(400);
  // Bound bytes read without trusting the transport's Content-Length.
  const reader = request.body.getReader();
  const bytes = new Uint8Array(16);
  let n = 0;
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    if (n + value.byteLength > bytes.length) { void reader.cancel().catch(()=>{}); return safe(400); }
    bytes.set(value,n);
    n += value.byteLength;
  }
  let event;
  try {event = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,n));}
  catch {return safe(400);}
  if (!ids.has(event)) return safe(400);
  if (!env.HC_TOTALS || env.HC_COUNTING !== 'enabled') return safe(503);
  try {
    await env.HC_TOTALS.prepare('UPDATE interaction_totals SET total = total + 1 WHERE event = ?').bind(event).run();
  } catch {return safe(503);}
  return safe(204);
}
