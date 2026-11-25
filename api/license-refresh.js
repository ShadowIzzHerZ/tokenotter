// POST /api/license-refresh { key } -> { license }
// Renews a Max key while its Razorpay subscription is still active. Cancelled or unpaid
// subscriptions get no new key, so Max lapses when the current key expires.
import { cors, razorpayGet } from './_razorpay.js';
import { issueLicense, readLicense } from './_license.js';

const LIVE = new Set(['active', 'authenticated']);

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const c = readLicense((req.body || {}).key);
    if (!c || c.plan !== 'max' || !c.sub) return res.status(400).json({ error: 'Not a valid TokenOtter license key' });
    const sub = await razorpayGet('/subscriptions/' + encodeURIComponent(c.sub));
    if (!LIVE.has(sub.status)) return res.status(402).json({ error: 'Subscription is ' + sub.status + '; renew it to keep Max' });
    // A renewed key lasts until the paid-through date plus 7 days of grace for the next charge to land.
    const paidThrough = Math.max(sub.current_end || 0, sub.charge_at || 0);
    const exp = paidThrough ? paidThrough + 7 * 86400 : undefined;
    if (exp && exp < Date.now() / 1000) return res.status(402).json({ error: 'Subscription is past its paid period; renew it to keep Max' });
    res.status(200).json({ license: issueLicense(c.sub, exp) });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
}
