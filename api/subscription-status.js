// POST /api/subscription-status { key } -> { state, paidCount, nextChargeAt, endedAt, accessUntil, canCancel }
import { cors, razorpayGet } from './_razorpay.js';
import { describe, keyOwner } from './_subscription.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const who = keyOwner(req);
    if (!who) return res.status(400).json({ error: 'That is not a valid TokenOtter license key' });
    res.status(200).json(describe(await razorpayGet('/subscriptions/' + encodeURIComponent(who.id)), who.accessUntil));
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
}
