// POST /api/cancel-subscription { key } -> { state: 'cancelled', cancelled, accessUntil, already? }
// Cancels at once, so no further charge can happen. (Razorpay's "cancel at the end of the cycle"
// shows no scheduled change afterwards, so it cannot be checked; an immediate cancel can.)
// The customer keeps Max until their license key runs out, which is the period they paid for.
// Cancelling twice is harmless.
import { cors, razorpay, razorpayGet } from './_razorpay.js';
import { describe, keyOwner } from './_subscription.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const who = keyOwner(req);
    if (!who) return res.status(400).json({ error: 'That is not a valid TokenOtter license key' });
    const path = '/subscriptions/' + encodeURIComponent(who.id);
    const before = describe(await razorpayGet(path), who.accessUntil);
    if (!before.canCancel) return res.status(200).json({ ...before, already: true });
    await razorpay(path + '/cancel', { cancel_at_cycle_end: 0 });
    // Trust what Razorpay reports afterwards, not our own request.
    const after = describe(await razorpayGet(path), who.accessUntil);
    if (after.state !== 'cancelled') return res.status(502).json({ error: 'Razorpay did not confirm the cancellation. Please email us so we can cancel it by hand.' });
    res.status(200).json({ ...after, cancelled: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
}
