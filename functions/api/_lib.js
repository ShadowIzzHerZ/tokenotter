// Shared helpers for the Pages Functions. Secrets come only from Cloudflare env vars
// (wrangler pages secret put NAME); none are in this repo.
const enc = new TextEncoder();
const PKCS8_ED25519 = Uint8Array.from([0x30,0x2e,0x02,0x01,0x00,0x30,0x05,0x06,0x03,0x2b,0x65,0x70,0x04,0x22,0x04,0x20]);
const DAYS = 35; // a key outlives one billing month; it is refreshed while the subscription stays active

export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const fail = (message, status) => Object.assign(new Error(message), { status });

// api(fn): POST-only JSON handler with CORS. fn(body, env, request) returns an object, or [status, object].
export function api(fn) {
  return async ({ request, env }) => {
    const h = { 'Content-Type': 'application/json' };
    const o = request.headers.get('Origin');
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').filter(Boolean);
    if (o && allowed.includes(o)) {
      Object.assign(h, { 'Access-Control-Allow-Origin': o, Vary: 'Origin', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    }
    const send = (status, data) => new Response(data === null ? null : JSON.stringify(data), { status, headers: h });
    if (request.method === 'OPTIONS') return send(204, null);
    if (request.method !== 'POST') return send(405, { error: 'Use POST' });
    let body;
    try { body = await request.json(); } catch { return send(400, { error: 'Invalid JSON' }); }
    try {
      const r = await fn(body || {}, env, request);
      return Array.isArray(r) ? send(r[0], r[1]) : send(200, r);
    } catch (e) {
      if (!e.status) console.error(e);
      return send(e.status || 500, { error: e.status ? e.message : 'Something went wrong' });
    }
  };
}

export function creds(env) {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw fail('Payments are not configured', 500);
  return { id: env.RAZORPAY_KEY_ID, secret: env.RAZORPAY_KEY_SECRET };
}

async function rz(env, path, init) {
  const { id, secret } = creds(env);
  const r = await fetch('https://api.razorpay.com/v1' + path, { ...init, headers: { ...init?.headers, Authorization: 'Basic ' + btoa(id + ':' + secret) } });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw fail('Razorpay rejected the API keys', 401);
  if (!r.ok && init?.method !== 'POST' && (r.status === 404 || r.status === 400)) throw fail('Subscription not found', 400);
  if (!r.ok) throw fail('Razorpay request failed', 500);
  return data;
}
export const razorpayGet = (env, path) => rz(env, path);
export const razorpay = (env, path, body) => rz(env, path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// Subscription signature: HMAC-SHA256(payment_id + "|" + subscription_id, key_secret), hex. verify() compares in constant time.
export async function validSignature(paymentId, subscriptionId, signature, secret) {
  const hex = String(signature);
  if (!/^[0-9a-f]{64}$/.test(hex)) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, Uint8Array.from(hex.match(/../g), (b) => parseInt(b, 16)), enc.encode(paymentId + '|' + subscriptionId));
}

// Licenses: "TOKENOTTER1." + base64url(payload JSON) + "." + base64url(ed25519 signature of that payload).
// LICENSE_SIGNING_KEY is a base64 32-byte seed. The binary checks the same format.
async function signingKey(env) {
  const seed = Uint8Array.from(atob(env.LICENSE_SIGNING_KEY || ''), (c) => c.charCodeAt(0));
  if (seed.length !== 32) throw fail('Licensing is not configured', 500);
  const der = new Uint8Array(48); der.set(PKCS8_ED25519); der.set(seed, 16);
  return crypto.subtle.importKey('pkcs8', der, { name: 'Ed25519' }, true, ['sign']);
}

// expiresAt (epoch seconds, optional) caps the key's life: a renewed key never outlasts what was paid for.
export async function issueLicense(env, subscriptionId, expiresAt) {
  const now = Math.floor(Date.now() / 1000);
  const exp = Math.min(now + DAYS * 86400, expiresAt || Infinity);
  const payload = b64u(enc.encode(JSON.stringify({ plan: 'max', sub: subscriptionId, iat: now, exp })));
  const sig = await crypto.subtle.sign({ name: 'Ed25519' }, await signingKey(env), enc.encode(payload));
  return 'TOKENOTTER1.' + payload + '.' + b64u(sig);
}

// readLicense checks a key's signature (expired keys are fine here: refresh renews them) and returns its claims, or null.
export async function readLicense(env, key) {
  const m = /^TOKENOTTER1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(key || '').trim());
  if (!m) return null;
  const { x } = await crypto.subtle.exportKey('jwk', await signingKey(env));
  const pub = await crypto.subtle.importKey('jwk', { kty: 'OKP', crv: 'Ed25519', x }, { name: 'Ed25519' }, false, ['verify']);
  if (!(await crypto.subtle.verify({ name: 'Ed25519' }, pub, unb64u(m[2]), enc.encode(m[1])))) return null;
  try { return JSON.parse(new TextDecoder().decode(unb64u(m[1]))); } catch { return null; }
}

// The license key is the proof of ownership: it is signed and names the subscription.
// Returns { id, accessUntil } (accessUntil: when this key stops working, epoch seconds), or null.
export async function keyOwner(env, body) {
  const c = await readLicense(env, body.key);
  return c && c.plan === 'max' && c.sub ? { id: c.sub, accessUntil: c.exp || null } : null;
}

const DONE = new Set(['cancelled', 'completed', 'expired']);

// state: active | unpaid | past_due | cancelled. accessUntil: the key's own expiry, shown to the
// customer after cancelling, since Max works until the key runs out.
export function describe(sub, accessUntil) {
  const st = sub.status;
  let state = 'active';
  if (DONE.has(st)) state = 'cancelled';
  else if (st === 'created' || st === 'authenticated') state = 'unpaid';
  else if (st === 'pending' || st === 'halted') state = 'past_due';
  const now = Date.now() / 1000;
  return {
    state,
    paidCount: sub.paid_count || 0,
    nextChargeAt: state === 'active' ? sub.charge_at || null : null,
    endedAt: state === 'cancelled' ? sub.ended_at || null : null,
    accessUntil: accessUntil && accessUntil > now ? accessUntil : null,
    canCancel: state !== 'cancelled',
  };
}

// Shared by verify-payment and license-refresh: only a live subscription earns a key, and the key never
// outlasts the paid-through date plus 7 days for the next charge to land. Returns { exp } or { error }.
const LIVE = new Set(['active', 'authenticated']);
export function paidCap(sub) {
  if (!LIVE.has(sub.status)) return { error: 'Subscription is ' + sub.status + '; renew it to keep Max' };
  const paidThrough = Math.max(sub.current_end || 0, sub.charge_at || 0);
  const exp = paidThrough ? paidThrough + 7 * 86400 : undefined;
  if (exp && exp < Date.now() / 1000) return { error: 'Subscription is past its paid period; renew it to keep Max' };
  return { exp };
}
