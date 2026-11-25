// POST /api/verify-payment { razorpay_payment_id, razorpay_subscription_id, razorpay_signature }
// Succeeds only when the signature matches. Nothing is marked paid otherwise.
import { api, creds, validSignature, issueLicense } from './_lib.js';

export const onRequest = api(async (b, env) => {
  const { razorpay_payment_id: pid, razorpay_subscription_id: sid, razorpay_signature: sig } = b;
  if (!pid || !sid || !sig) return [400, { verified: false, error: 'Missing payment fields' }];
  if (!(await validSignature(pid, sid, sig, creds(env).secret))) return [400, { verified: false, error: 'Signature does not match' }];
  // Paid: hand back a Max license key for this subscription.
  return { verified: true, subscription_id: sid, payment_id: pid, license: await issueLicense(env, sid) };
});
