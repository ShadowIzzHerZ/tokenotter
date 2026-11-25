// Shared by the manage endpoints: who the caller is, and a safe summary of a Razorpay subscription.
import { readLicense } from './_license.js';

export function body(req) {
  const b = req.body;
  if (typeof b === 'string') { try { return JSON.parse(b || '{}'); } catch { return {}; } }
  return b || {};
}

// The license key is the proof of ownership: it is signed and names the subscription.
// Returns { id, accessUntil } (accessUntil: when this key stops working, epoch seconds), or null.
export function keyOwner(req) {
  const c = readLicense(body(req).key);
  return c && c.plan === 'max' && c.sub ? { id: c.sub, accessUntil: c.exp || null } : null;
}

const DONE = new Set(['cancelled', 'completed', 'expired']);

// state: active | unpaid | past_due | cancelled. accessUntil: the key's own expiry, shown to the
// customer after cancelling, since Max works until the key runs out.
export function describe(sub, accessUntil) {
  const st = sub.status;
  let state = 'active';
  if (DONE.has(st)) state = 'cancelled';
  else if (st === 'created' || st === 'authenticated') state = 'unpaid';
  else if (st === 'pending' || st === 'halted') state = 'past_due';
  const now = Date.now() / 1000;
  return {
    state,
    paidCount: sub.paid_count || 0,
    nextChargeAt: state === 'active' ? sub.charge_at || null : null,
    endedAt: state === 'cancelled' ? sub.ended_at || null : null,
    accessUntil: accessUntil && accessUntil > now ? accessUntil : null,
    canCancel: state !== 'cancelled',
  };
}
