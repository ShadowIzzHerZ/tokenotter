// POST /api/verify-payment { razorpay_payment_id, razorpay_subscription_id, razorpay_signature }
// Succeeds only when the signature matches. Nothing is marked paid otherwise.
import { cors, creds, validSignature } from './_razorpay.js';

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const b = req.body || {};
  const { razorpay_payment_id: pid, razorpay_subscription_id: sid, razorpay_signature: sig } = typeof b === 'string' ? JSON.parse(b || '{}') : b;
  if (!pid || !sid || !sig) return res.status(400).json({ verified: false, error: 'Missing payment fields' });
  try {
    if (!validSignature(pid, sid, sig, creds().secret)) return res.status(400).json({ verified: false, error: 'Signature does not match' });
    res.status(200).json({ verified: true, subscription_id: sid, payment_id: pid });
  } catch (e) {
    res.status(e.status || 500).json({ verified: false, error: e.message });
  }
}
