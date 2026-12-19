import crypto from "crypto";
import type { NextRequest } from "next/server";

export type AuthProviderKind = "google" | "supabase_google" | "supabase_email";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  firstName: string;
  avatarUrl: string | null;
  provider: AuthProviderKind;
  emailVerified: boolean;
}

export const SESSION_COOKIE_NAME = "kaamigo_session";
export const OAUTH_TX_COOKIE_NAME = "kaamigo_oauth_tx";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const OAUTH_TX_MAX_AGE_SECONDS = 60 * 10; // 10 minutes

function readEnv(key: string): string {
  return process.env[key]?.trim() ?? "";
}

export function getGoogleOAuthConfig(): {
  clientId: string;
  clientSecret: string;
  isConfigured: boolean;
} {
  const clientId = readEnv("GOOGLE_CLIENT_ID");
  const clientSecret = readEnv("GOOGLE_CLIENT_SECRET");

  const looksPlaceholder =
    !clientId ||
    !clientSecret ||
    clientId.includes("your-google-client-id") ||
    clientSecret.includes("your-google-client-secret");

  return {
    clientId,
    clientSecret,
    isConfigured: !looksPlaceholder,
  };
}

function getSigningSecret(): Buffer {
  const explicitSecret = readEnv("AUTH_SECRET") || readEnv("NEXTAUTH_SECRET");
  if (explicitSecret.length >= 16) {
    return crypto.createHash("sha256").update(explicitSecret).digest();
  }

  const fallbackSeed =
    readEnv("GOOGLE_CLIENT_SECRET") ||
    readEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
    "kaamigo-dev-ephemeral-secret";

  return crypto
    .createHash("sha256")
    .update(`kaamigo-session-v1:${fallbackSeed}`)
    .digest();
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, "base64").toString("utf8");
}

function signString(data: string): string {
  return base64UrlEncode(
    crypto.createHmac("sha256", getSigningSecret()).update(data).digest()
  );
}

export function createSignedToken<T extends Record<string, unknown>>(
  payload: T,
  ttlSeconds: number
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = signString(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySignedToken<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = signString(encodedPayload);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as T & {
      exp?: number;
    };
    if (typeof parsed.exp === "number" && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function generatePkcePair(): {
  codeVerifier: string;
  codeChallenge: string;
} {
  const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
  const codeChallenge = base64UrlEncode(
    crypto.createHash("sha256").update(codeVerifier).digest()
  );
  return { codeVerifier, codeChallenge };
}

export function generateOAuthState(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function sanitizeRedirectPath(raw: string | null | undefined): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }
  return trimmed;
}

export function resolveRequestOrigin(request: NextRequest): string {
  const configuredAppUrl = readEnv("NEXT_PUBLIC_APP_URL");
  if (configuredAppUrl) {
    try {
      return new URL(configuredAppUrl).origin;
    } catch {
      // Fall through to request origin
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";

  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }

  return request.nextUrl.origin;
}

export function extractFirstName(fullName: string, email: string): string {
  const cleaned = fullName.trim();
  if (cleaned) {
    return cleaned.split(/\s+/)[0] ?? cleaned;
  }
  const localPart = email.split("@")[0] ?? "Friend";
  return localPart.charAt(0).toUpperCase() + localPart.slice(1);
}
