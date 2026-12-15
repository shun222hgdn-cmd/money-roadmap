/**
 * 端末側での暗号化（AES-GCM）。鍵はログインのパスワードから PBKDF2 で作る。
 * サーバーには暗号文しか置かないので、Supabase の管理画面からも中身は読めない。
 */
const ITER = 310_000
const enc = new TextEncoder()
const dec = new TextDecoder()

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function deriveKey(password: string, salt: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER },
    base,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
}

export const exportKey = async (k: CryptoKey) => b64(await crypto.subtle.exportKey('raw', k))
export const importKey = (s: string) => crypto.subtle.importKey('raw', unb64(s), 'AES-GCM', true, ['encrypt', 'decrypt'])

export async function encrypt(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text))
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) })
}

export async function decrypt(key: CryptoKey, payload: string): Promise<string> {
  const p = JSON.parse(payload) as { v: number; iv: string; ct: string }
  if (p.v !== 1) throw new Error('unsupported')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv) }, key, unb64(p.ct))
  return dec.decode(pt)
}
