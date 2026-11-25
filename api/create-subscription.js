// POST /api/create-subscription -> { subscription_id, key_id }
// Starts a TokenOtter Max monthly subscription on the plan in RAZORPAY_PLAN_ID.
import { cors, razorpay, creds } from './_razorpay.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    const plan = process.env.RAZORPAY_PLAN_ID;
    if (!plan) return res.status(500).json({ error: 'Payments are not configured' });
    const sub = await razorpay('/subscriptions', { plan_id: plan, total_count: 120, customer_notify: 1, notes: { product: 'tokenotter-max' } });
    res.status(200).json({ subscription_id: sub.id, key_id: creds().id }); // key_id is public; the secret never leaves the server
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message });
  }
}
