// POST /api/create-subscription -> { subscription_id, key_id }
// Starts a TokenOtter Max monthly subscription on the plan in RAZORPAY_PLAN_ID. Needs a signed-in user:
// "Authorization: Bearer <Supabase access token>", so anonymous callers cannot create subscriptions.
import { api, razorpay, creds } from './_lib.js';

export const onRequest = api(async (_body, env, request) => {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const u = token && env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY && await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: 'Bearer ' + token } });
  if (!u || !u.ok) return [401, { error: 'Sign in to upgrade' }];
  if (!env.RAZORPAY_PLAN_ID) return [500, { error: 'Payments are not configured' }];
  const sub = await razorpay(env, '/subscriptions', { plan_id: env.RAZORPAY_PLAN_ID, total_count: 120, customer_notify: 1, notes: { product: 'tokenotter-max' } });
  return { subscription_id: sub.id, key_id: creds(env).id }; // key_id is public; the secret never leaves the server
});
