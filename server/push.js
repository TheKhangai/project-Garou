// Web Push without a library: RFC 8291 (encryption, aes128gcm) and RFC 8292 (VAPID, who is sending). The push service sees only ciphertext.
const enc = new TextEncoder();
export const bytes = text => { try { return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return new Uint8Array(); } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const join = (...parts) => new Uint8Array(parts.flatMap(p => [...p]));
const P256 = { name: 'ECDH', namedCurve: 'P-256' };
async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

// The address comes from the phone and the Worker posts to it: only real push services, never any other host
const HOSTS = /^([\w-]+\.)*(push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com|fcm\.googleapis\.com)$/;
export function validSub(s) {
  let u; try { u = new URL(s?.endpoint); } catch { return false; }
  return u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname) && s.endpoint.length < 1000 && typeof s.keys?.p256dh === 'string' && typeof s.keys.auth === 'string' && bytes(s.keys.p256dh).length === 65 && bytes(s.keys.auth).length === 16;
}

export async function encrypt(text, { p256dh, auth }) {
  const theirs = bytes(p256dh), pair = await crypto.subtle.generateKey(P256, true, ['deriveBits']), mine = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, P256, false, []) }, pair.privateKey, 256));
  const secret = await hkdf(bytes(auth), shared, join(enc.encode('WebPush: info\0'), theirs, mine), 32);
  const key = await crypto.subtle.importKey('raw', await hkdf(salt, secret, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(salt, secret, enc.encode('Content-Encoding: nonce\0'), 12) }, key, join(enc.encode(text), [2]));
  return join(salt, [0, 0, 16, 0, 65], mine, new Uint8Array(sealed)); // record size 4096, then our public key
}

// -> the push service's HTTP status; 404 and 410 mean the phone turned it off
export async function send(sub, message, vapid, { ttl = 7200, urgency = 'normal' } = {}) { // two hours late is no use
  const { kty, crv, x, y, d } = JSON.parse(vapid), part = o => b64(enc.encode(JSON.stringify(o)));
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const claim = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://thekhangai.github.io/project-Garou/' })}`;
  const sig = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(claim)));
  const res = await fetch(sub.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), body: await encrypt(JSON.stringify(message), sub.keys),
    headers: { authorization: `vapid t=${claim}.${sig}, k=${b64(join([4], bytes(x), bytes(y)))}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency } });
  return res.status;
}
