// Issues TokenOtter Max license keys. Same format the binary checks:
// "TOKENOTTER1." + base64url(payload JSON) + "." + base64url(ed25519 signature of that payload).
// The signing key comes only from LICENSE_SIGNING_KEY (base64 32-byte seed), never this repo.
import crypto from 'node:crypto';

const PKCS8_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex');
const DAYS = 35; // a key outlives one billing month; it is refreshed while the subscription stays active

function signingKey() {
  const seed = Buffer.from(process.env.LICENSE_SIGNING_KEY || '', 'base64');
  if (seed.length !== 32) throw Object.assign(new Error('Licensing is not configured'), { status: 500 });
  return crypto.createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, seed]), format: 'der', type: 'pkcs8' });
}

// expiresAt (epoch seconds, optional) caps the key's life: a renewed key never outlasts what was paid for.
export function issueLicense(subscriptionId, expiresAt) {
  const now = Math.floor(Date.now() / 1000);
  const exp = Math.min(now + DAYS * 86400, expiresAt || Infinity);
  const payload = Buffer.from(JSON.stringify({ plan: 'max', sub: subscriptionId, iat: now, exp })).toString('base64url');
  const sig = crypto.sign(null, Buffer.from(payload), signingKey()).toString('base64url');
  return 'TOKENOTTER1.' + payload + '.' + sig;
}

// readLicense checks a key's signature (expired keys are fine here: refresh renews them)
// and returns its claims, or null.
export function readLicense(key) {
  const m = /^TOKENOTTER1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(String(key || '').trim());
  if (!m) return null;
  const pub = crypto.createPublicKey(signingKey());
  if (!crypto.verify(null, Buffer.from(m[1]), pub, Buffer.from(m[2], 'base64url'))) return null;
  try { return JSON.parse(Buffer.from(m[1], 'base64url').toString()); } catch { return null; }
}
