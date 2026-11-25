// POST /api/license-refresh { key } -> { license }
// Renews a Max key while its Razorpay subscription is still active. Cancelled or unpaid
// subscriptions get no new key, so Max lapses when the current key expires.
import { api, razorpayGet, issueLicense, readLicense } from './_lib.js';

const LIVE = new Set(['active', 'authenticated']);

export const onRequest = api(async (b, env) => {
  const c = await readLicense(env, b.key);
  if (!c || c.plan !== 'max' || !c.sub) return [400, { error: 'Not a valid TokenOtter license key' }];
  const sub = await razorpayGet(env, '/subscriptions/' + encodeURIComponent(c.sub));
  if (!LIVE.has(sub.status)) return [402, { error: 'Subscription is ' + sub.status + '; renew it to keep Max' }];
  // A renewed key lasts until the paid-through date plus 7 days of grace for the next charge to land.
  const paidThrough = Math.max(sub.current_end || 0, sub.charge_at || 0);
  const exp = paidThrough ? paidThrough + 7 * 86400 : undefined;
  if (exp && exp < Date.now() / 1000) return [402, { error: 'Subscription is past its paid period; renew it to keep Max' }];
  return { license: await issueLicense(env, c.sub, exp) };
});
