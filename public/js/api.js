// Talks to the Node server. The hosted preview swaps in window.ZAIB_DEMO instead.
const demo = () => globalThis.ZAIB_DEMO;
export async function api(path, method = 'GET', body) {
  if (demo()) return demo().api(path, method, body);
  const raw = body instanceof Blob;
  const r = await fetch('/api/' + path, { method, headers: body && !raw ? { 'content-type': 'application/json' } : undefined, body: raw ? body : body && JSON.stringify(body) })
    .catch(() => { throw new Error('No connection. Please try again.'); });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong'), { code: r.status });
  return d;
}
export function live(query, on) { // on = {event: fn}
  if (demo()) return demo().live(query, on);
  const es = new EventSource('/api/live?' + query);
  for (const [k, f] of Object.entries(on)) if (k !== 'open') es.addEventListener(k, (e) => f(JSON.parse(e.data)));
  if (on.open) es.onopen = on.open;
  return () => es.close();
}
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const V = globalThis.ASSETS ? '?v=' + globalThis.ASSETS : '';
export const src = (u) => (/^(data|blob):/.test(u) ? u : u ? String(u).replace(/^\//, '') + (/^\/?img\//.test(u) ? V : '') : '');
