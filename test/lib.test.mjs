import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { issueLicense, readLicense, paidCap, describe, validSignature } from '../functions/api/_lib.js';

const seed = Buffer.alloc(32, 7);
const env = { LICENSE_SIGNING_KEY: seed.toString('base64') };
const now = () => Math.floor(Date.now() / 1000);

test('issued key verifies with an independent Ed25519 check (the same check the binary does)', async () => {
  const key = await issueLicense(env, 'sub_1');
  const [, payload, sig] = key.split('.');
  const priv = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
  assert.ok(crypto.verify(null, Buffer.from(payload), crypto.createPublicKey(priv), Buffer.from(sig, 'base64url')));
  assert.equal((await readLicense(env, key)).sub, 'sub_1');
});

test('tampered key is rejected', async () => {
  const [p, payload, sig] = (await issueLicense(env, 'sub_1')).split('.');
  const forged = Buffer.from(JSON.stringify({ plan: 'max', sub: 'sub_2', exp: now() + 1e7 })).toString('base64url');
  assert.equal(await readLicense(env, [p, forged, sig].join('.')), null);
});

test('a key never outlasts the cap', async () => {
  const exp = now() + 3600;
  assert.equal((await readLicense(env, await issueLicense(env, 'sub_1', exp))).exp, exp);
});

test('paidCap refuses cancelled and lapsed subscriptions, caps live ones', () => {
  assert.match(paidCap({ status: 'cancelled' }).error, /cancelled/);
  assert.match(paidCap({ status: 'active', current_end: now() - 30 * 86400 }).error, /past its paid period/);
  const end = now() + 10 * 86400;
  assert.equal(paidCap({ status: 'active', current_end: end }).exp, end + 7 * 86400);
});

test('describe maps Razorpay states', () => {
  for (const [st, want] of [['active', 'active'], ['created', 'unpaid'], ['halted', 'past_due'], ['cancelled', 'cancelled']]) assert.equal(describe({ status: st }).state, want);
  assert.equal(describe({ status: 'cancelled' }).canCancel, false);
});

test('payment signature: only the exact HMAC passes', async () => {
  const good = crypto.createHmac('sha256', 'secret').update('pay_1|sub_1').digest('hex');
  assert.equal(await validSignature('pay_1', 'sub_1', good, 'secret'), true);
  assert.equal(await validSignature('pay_1', 'sub_2', good, 'secret'), false);
  assert.equal(await validSignature('pay_1', 'sub_1', 'x', 'secret'), false);
});
