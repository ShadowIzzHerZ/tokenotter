// POST /api/create-subscription -> { subscription_id, key_id }
// Starts a TokenOtter Max monthly subscription on the plan in RAZORPAY_PLAN_ID.
import { api, razorpay, creds } from './_lib.js';

export const onRequest = api(async (_body, env) => {
  if (!env.RAZORPAY_PLAN_ID) return [500, { error: 'Payments are not configured' }];
  const sub = await razorpay(env, '/subscriptions', { plan_id: env.RAZORPAY_PLAN_ID, total_count: 120, customer_notify: 1, notes: { product: 'tokenotter-max' } });
  return { subscription_id: sub.id, key_id: creds(env).id }; // key_id is public; the secret never leaves the server
});
