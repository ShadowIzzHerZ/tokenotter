// POST /api/ingest  Authorization: Bearer <api key>  { events: [...] }
// Stores usage events for the account that owns the key. Resending an event_id is ignored.
// Event: { event_id, ts, project, model?, input_tokens, output_tokens, cost_usd, saved_usd?, could_save_usd? }
import { api, b64u } from './_lib.js';

const MAX_EVENTS = 500;
const bad = (m) => Object.assign(new Error(m), { status: 400 });
const num = (v, name, max = 1e8) => { const n = Number(v ?? 0); if (!Number.isFinite(n) || n < 0 || n > max) throw bad(name + ' must be a non-negative number'); return n; };
const str = (v, name, req) => { const s = String(v ?? ''); if ((req && !s) || s.length > 200) throw bad(name + ' is missing or longer than 200 characters'); return s; };

export const onRequest = api(async (b, env, request) => {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return [500, { error: 'Dashboard storage is not configured' }];
  const key = /^Bearer (to_[A-Za-z0-9_-]{20,})$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!key) return [401, { error: 'Missing API key' }];
  const sb = (path, init) => fetch(env.SUPABASE_URL + '/rest/v1/' + path, { ...init, headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json', ...init?.headers } });

  const hash = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
  const owner = await (await sb('api_keys?select=user_id&key_hash=eq.' + hash)).json();
  if (!Array.isArray(owner) || !owner[0]) return [401, { error: 'Unknown API key' }];

  const events = b.events;
  if (!Array.isArray(events) || !events.length || events.length > MAX_EVENTS) throw bad('events must be 1 to ' + MAX_EVENTS + ' items');
  const rows = events.map((e) => ({
    user_id: owner[0].user_id,
    event_id: str(e.event_id, 'event_id', true),
    ts: (() => { const d = new Date(e.ts); if (isNaN(d)) throw bad('ts must be a date'); return d.toISOString(); })(),
    project: str(e.project, 'project', true),
    model: str(e.model, 'model'),
    input_tokens: Math.round(num(e.input_tokens, 'input_tokens', 1e15)),
    output_tokens: Math.round(num(e.output_tokens, 'output_tokens', 1e15)),
    cost_usd: num(e.cost_usd, 'cost_usd'),
    saved_usd: num(e.saved_usd, 'saved_usd'),
    could_save_usd: num(e.could_save_usd, 'could_save_usd'),
  }));
  const r = await sb('usage_events?on_conflict=user_id,event_id', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(rows) });
  if (!r.ok) return [500, { error: 'Could not store events' }];
  return { stored: rows.length };
});
