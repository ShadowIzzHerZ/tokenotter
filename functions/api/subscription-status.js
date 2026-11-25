// POST /api/subscription-status { key } -> { state, paidCount, nextChargeAt, endedAt, accessUntil, canCancel }
import { api, razorpayGet, describe, keyOwner } from './_lib.js';

export const onRequest = api(async (b, env) => {
  const who = await keyOwner(env, b);
  if (!who) return [400, { error: 'That is not a valid TokenOtter license key' }];
  return describe(await razorpayGet(env, '/subscriptions/' + encodeURIComponent(who.id)), who.accessUntil);
});
