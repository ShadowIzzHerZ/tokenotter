// POST /api/license-refresh { key } -> { license }
// Renews a Max key while its Razorpay subscription is still active. Cancelled or unpaid
// subscriptions get no new key, so Max lapses when the current key expires.
import { api, razorpayGet, issueLicense, readLicense, paidCap } from './_lib.js';

export const onRequest = api(async (b, env) => {
  const c = await readLicense(env, b.key);
  if (!c || c.plan !== 'max' || !c.sub) return [400, { error: 'Not a valid TokenOtter license key' }];
  const sub = await razorpayGet(env, '/subscriptions/' + encodeURIComponent(c.sub));
  const cap = paidCap(sub);
  if (cap.error) return [402, { error: cap.error }];
  return { license: await issueLicense(env, c.sub, cap.exp) };
});
