// POST /api/cancel-subscription { key } -> { state: 'cancelled', cancelled, accessUntil, already? }
// Cancels at once, so no further charge can happen. The customer keeps Max until their license
// key runs out, which is the period they paid for. Cancelling twice is harmless.
import { api, razorpay, razorpayGet, describe, keyOwner } from './_lib.js';

export const onRequest = api(async (b, env) => {
  const who = await keyOwner(env, b);
  if (!who) return [400, { error: 'That is not a valid TokenOtter license key' }];
  const path = '/subscriptions/' + encodeURIComponent(who.id);
  const before = describe(await razorpayGet(env, path), who.accessUntil);
  if (!before.canCancel) return { ...before, already: true };
  await razorpay(env, path + '/cancel', { cancel_at_cycle_end: 0 });
  // Trust what Razorpay reports afterwards, not our own request.
  const after = describe(await razorpayGet(env, path), who.accessUntil);
  if (after.state !== 'cancelled') return [502, { error: 'Razorpay did not confirm the cancellation. Please email us so we can cancel it by hand.' }];
  return { ...after, cancelled: true };
});
