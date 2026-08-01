import { randomBytes, createHash } from "node:crypto";

/** Generate a cryptographically random correlation / request ID. */
export function createId(prefix = ""): string {
  const id = randomBytes(16).toString("hex");
  return prefix ? `${prefix}_${id}` : id;
}

/** Generate a PKCE code verifier (43–128 chars, URL-safe). */
export function generateCodeVerifier(length = 64): string {
  const bytes = randomBytes(length);
  return base64Url(bytes).slice(0, length);
}

/** Derive a PKCE S256 code challenge from a verifier. */
export function generateCodeChallenge(verifier: string): string {
  const hash = createHash("sha256").update(verifier).digest();
  return base64Url(hash);
}

/** Generate a CSRF state token. */
export function generateState(): string {
  return base64Url(randomBytes(32));
}

export function base64Url(input: Buffer | Uint8Array | string): string {
  const buf = typeof input === "string" ? Buffer.from(input) : Buffer.from(input);
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  let result = 0;
  for (let i = 0; i < bufA.length; i++) {
    result |= (bufA[i] ?? 0) ^ (bufB[i] ?? 0);
  }
  return result === 0;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Display-only redaction — avoids leaking reusable token prefixes/suffixes. */
export function maskToken(token: string, _visible = 4): string {
  if (!token) return "[redacted]";
  if (token.length <= 16) return "[redacted]";
  return `[redacted…${token.slice(-2)}]`;
}
