// The browser half of Face ID sign-up and sign-in; server/passkey.js checks it.
export const SERVER = 'https://garou.thekhangai.workers.dev';
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const bytes = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function post(url, path, body, token) {
  let res, j; try { res = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(20000) }); j = await res.json(); } catch { throw new Error('Сервертэй холбогдож чадсангүй. Интернэтээ шалга.'); }
  if (!res.ok) throw new Error(j.error); return j;
}
async function face(work) {
  if (!globalThis.PublicKeyCredential) throw new Error('Энэ хөтөч Face ID-аар нэвтрэхийг дэмжихгүй байна. iPhone дээрээ Safari-аар нээгээрэй.');
  try { return await work(); } catch (e) {
    if (e.name === 'InvalidStateError') throw new Error('Энэ утсан дээр бүртгэл чинь аль хэдийн байна.');
    throw new Error('Face ID баталгаажсангүй. Settings дээр iCloud Keychain асаалттай эсэхийг шалгаад дахин оролд.');
  }
}

export async function signUp(url = SERVER, token) { // with a token: adds Face ID to that account
  const { challenge } = await post(url, '/v1/challenge'), day = new Date().toISOString().slice(0, 10);
  const c = await face(() => navigator.credentials.create({ publicKey: { rp: { id: location.hostname, name: 'FF2FF' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: `FF2FF ${day}`, displayName: 'FF2FF' }, challenge: bytes(challenge), pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, timeout: 120000 } }));
  return post(url, '/v1/signup', { id: c.id, client: b64(c.response.clientDataJSON), auth: b64(c.response.getAuthenticatorData()), key: b64(c.response.getPublicKey()) }, token);
}
export async function signIn(url = SERVER) {
  const { challenge } = await post(url, '/v1/challenge');
  const c = await face(() => navigator.credentials.get({ publicKey: { rpId: location.hostname, challenge: bytes(challenge), userVerification: 'required', timeout: 120000 } }));
  return post(url, '/v1/signin', { id: c.id, client: b64(c.response.clientDataJSON), auth: b64(c.response.authenticatorData), sig: b64(c.response.signature) });
}
