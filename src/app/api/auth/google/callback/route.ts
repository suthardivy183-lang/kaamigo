import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  createSignedToken,
  extractFirstName,
  getGoogleOAuthConfig,
  OAUTH_TX_COOKIE_NAME,
  resolveRequestOrigin,
  sanitizeRedirectPath,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  verifySignedToken,
  type AuthUser,
} from "@/lib/auth-server";

interface OAuthTxPayload {
  state: string;
  codeVerifier: string;
  next: string;
  mode: "login" | "signup";
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfoResponse {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  picture?: string;
}

function redirectWithError(
  origin: string,
  mode: "login" | "signup",
  errorCode: string
): NextResponse {
  const url = new URL(mode === "signup" ? "/signup" : "/login", origin);
  url.searchParams.set("error", errorCode);
  const res = NextResponse.redirect(url);
  res.cookies.delete(OAUTH_TX_COOKIE_NAME);
  return res;
}

export async function GET(request: NextRequest) {
  const origin = resolveRequestOrigin(request);
  const cookieStore = await cookies();
  const txCookie = cookieStore.get(OAUTH_TX_COOKIE_NAME)?.value;
  const tx = verifySignedToken<OAuthTxPayload>(txCookie);
  const mode = tx?.mode ?? "login";

  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) {
    return redirectWithError(
      origin,
      mode,
      oauthError === "access_denied" ? "cancelled" : "oauth_failed"
    );
  }

  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state");

  if (!tx || !code || !returnedState || returnedState !== tx.state) {
    return redirectWithError(origin, mode, "invalid_state");
  }

  const { clientId, clientSecret, isConfigured } = getGoogleOAuthConfig();
  if (!isConfigured) {
    return redirectWithError(origin, mode, "google_not_configured");
  }

  const redirectUri = `${origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: tx.codeVerifier,
      }),
    });

    const tokenJson = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokenJson.access_token) {
      return redirectWithError(origin, mode, "token_exchange_failed");
    }

    const userInfoRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
        },
      }
    );

    if (!userInfoRes.ok) {
      return redirectWithError(origin, mode, "profile_fetch_failed");
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfoResponse;
    if (!profile.sub || !profile.email) {
      return redirectWithError(origin, mode, "missing_profile_fields");
    }

    const fullName = profile.name?.trim() || profile.email.split("@")[0] || "Kaamigo User";
    const user: AuthUser = {
      id: `google_${profile.sub}`,
      email: profile.email,
      name: fullName,
      firstName:
        profile.given_name?.trim() || extractFirstName(fullName, profile.email),
      avatarUrl: profile.picture ?? null,
      provider: "google",
      emailVerified: Boolean(profile.email_verified),
    };

    const sessionToken = createSignedToken({ user }, SESSION_MAX_AGE_SECONDS);
    const nextPath = sanitizeRedirectPath(tx.next);
    const destination = new URL(nextPath, origin);
    destination.searchParams.set(
      "auth",
      mode === "signup" ? "signed_up" : "signed_in"
    );

    const response = NextResponse.redirect(destination);
    response.cookies.delete(OAUTH_TX_COOKIE_NAME);
    response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch {
    return redirectWithError(origin, mode, "oauth_network_error");
  }
}
