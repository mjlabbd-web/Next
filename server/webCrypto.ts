const PBKDF2_PREFIX = 'pbkdf2';
const PBKDF2_ITERATIONS = 100_000;

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function fromHex(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    out[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return out;
}

export function randomHex(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return toHex(bytes);
}

export function constantTimeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function constantTimeEqualStrings(a: string, b: string): boolean {
  const enc = new TextEncoder();
  return constantTimeEqualBytes(enc.encode(a), enc.encode(b));
}

async function derivePbkdf2Hex(
  secret: string,
  saltHex: string,
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await globalThis.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(saltHex),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return toHex(new Uint8Array(bits));
}

export async function hashSecretWeb(secret: string): Promise<string> {
  const saltHex = randomHex(16);
  const hashHex = await derivePbkdf2Hex(secret, saltHex, PBKDF2_ITERATIONS);
  return `${PBKDF2_PREFIX}:${saltHex}:${hashHex}`;
}

export async function verifyPbkdf2Secret(
  secret: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== PBKDF2_PREFIX) {
    return false;
  }
  const [, saltHex, expectedHex] = parts;
  const expectedBytes = fromHex(expectedHex);
  if (!expectedBytes) return false;

  const derivedHex = await derivePbkdf2Hex(secret, saltHex, PBKDF2_ITERATIONS);
  const derivedBytes = fromHex(derivedHex);
  if (!derivedBytes) return false;

  return constantTimeEqualBytes(derivedBytes, expectedBytes);
}
