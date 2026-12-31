// Sign-up and sign-in with a passkey (Face ID): no email, no password, nothing secret on the server. WebAuthn level 3, ES256 only (what iPhones make).
const bytes = text => { try { return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); } catch { return new Uint8Array(); } };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const sha = async data => new Uint8Array(await crypto.subtle.digest('SHA-256', data));
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const importKey = spki => crypto.subtle.importKey('spki', bytes(spki), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);

// what the browser signed: the right kind, our challenge, our site, and a person confirmed by face, finger or passcode. Returns the challenge, or null.
async function read(b, type, allowed) {
  let c; try { c = JSON.parse(new TextDecoder().decode(bytes(b.client))); } catch { return null; }
  const auth = bytes(b.auth);
  if (c.type !== type || typeof c.challenge !== 'string' || !allowed.test(c.origin) || c.crossOrigin || auth.length < 37) return null;
  if (!same(auth.slice(0, 32), await sha(new TextEncoder().encode(new URL(c.origin).hostname))) || (auth[32] & 5) !== 5) return null;
  return c.challenge;
}

export async function checkNew(b, allowed) { // registration; the key is not attested, so a liar only locks out themself
  const challenge = await read(b, 'webauthn.create', allowed), auth = bytes(b.auth);
  if (!challenge || !(auth[32] & 64) || auth.length < 55) return null;
  const id = b64(auth.slice(55, 55 + (auth[53] << 8 | auth[54])));
  try { await importKey(b.key); } catch { return null; }
  return id && id === b.id ? challenge : null;
}

export async function checkSigned(b, spki, allowed) {
  const challenge = await read(b, 'webauthn.get', allowed), sig = bytes(b.sig); if (!challenge) return null;
  // DER (two integers, each with its own length) to the plain 64 bytes WebCrypto wants
  const raw = new Uint8Array(64); let at = 2;
  for (const end of [32, 64]) { const n = sig[at + 1], part = sig.slice(at + 2, at + 2 + n); if (sig[at] !== 2 || !n || n > 33) return null; const v = part.slice(-32); raw.set(v, end - v.length); at += 2 + n; }
  const auth = bytes(b.auth), hash = await sha(bytes(b.client)), signed = new Uint8Array(auth.length + 32); signed.set(auth); signed.set(hash, auth.length);
  return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, await importKey(spki), raw, signed) ? challenge : null;
}
