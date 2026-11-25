// Shared helpers for the Razorpay serverless functions. Credentials come only from
// environment variables (set them in the Vercel dashboard); none are in this repo.
import crypto from 'node:crypto';

export function creds() {
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw Object.assign(new Error('Payments are not configured'), { status: 500 });
  return { id, secret };
}

// CORS: the site may be served from GitHub Pages while the API runs on Vercel.
const ALLOWED = (process.env.ALLOWED_ORIGINS || 'https://shadowizzherz.github.io').split(',');
export function cors(req, res) {
  const o = req.headers.origin;
  if (o && (ALLOWED.includes(o) || o.endsWith('.vercel.app'))) {
    res.setHeader('Access-Control-Allow-Origin', o);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') { res.status(204).end(); return true; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Use POST' }); return true; }
  return false;
}

export async function razorpayGet(path) {
  const { id, secret } = creds();
  const r = await fetch('https://api.razorpay.com/v1' + path, { headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') } });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error('Razorpay rejected the API keys'), { status: 401 });
  if (r.status === 404 || r.status === 400) throw Object.assign(new Error('Subscription not found'), { status: 400 });
  if (!r.ok) throw Object.assign(new Error(data?.error?.description || 'Razorpay request failed'), { status: 500 });
  return data;
}

export async function razorpay(path, body) {
  const { id, secret } = creds();
  const r = await fetch('https://api.razorpay.com/v1' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') },
    body: JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) throw Object.assign(new Error('Razorpay rejected the API keys'), { status: 401 });
  if (!r.ok) throw Object.assign(new Error(data?.error?.description || 'Razorpay request failed'), { status: 500 });
  return data;
}

// Subscription signature: HMAC-SHA256(payment_id + "|" + subscription_id, key_secret).
export function validSignature(paymentId, subscriptionId, signature, secret) {
  const want = crypto.createHmac('sha256', secret).update(paymentId + '|' + subscriptionId).digest('hex');
  const a = Buffer.from(want), b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
