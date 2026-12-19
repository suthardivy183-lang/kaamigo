import { NextResponse, type NextRequest } from "next/server";
import {
  createSignedToken,
  generateOAuthState,
  generatePkcePair,
  getGoogleOAuthConfig,
  OAUTH_TX_COOKIE_NAME,
  OAUTH_TX_MAX_AGE_SECONDS,
  resolveRequestOrigin,
  sanitizeRedirectPath,
} from "@/lib/auth-server";

export async function GET(request: NextRequest) {
  const modeParam = request.nextUrl.searchParams.get("mode");
  const mode = modeParam === "signup" ? "signup" : "login";
  const nextPath = sanitizeRedirectPath(request.nextUrl.searchParams.get("next"));
  const origin = resolveRequestOrigin(request);

  const { clientId, isConfigured } = getGoogleOAuthConfig();

  if (!isConfigured) {
    const fallbackRoute = mode === "signup" ? "/signup" : "/login";
    const url = new URL(fallbackRoute, origin);
    url.searchParams.set("error", "google_not_configured");
    if (nextPath !== "/") url.searchParams.set("next", nextPath);
    return NextResponse.redirect(url);
  }

  const state = generateOAuthState();
  const { codeVerifier, codeChallenge } = generatePkcePair();
  const redirectUri = `${origin}/api/auth/google/callback`;

  const googleAuthUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  googleAuthUrl.searchParams.set("client_id", clientId);
  googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
  googleAuthUrl.searchParams.set("response_type", "code");
  googleAuthUrl.searchParams.set("scope", "openid email profile");
  googleAuthUrl.searchParams.set("state", state);
  googleAuthUrl.searchParams.set("code_challenge", codeChallenge);
  googleAuthUrl.searchParams.set("code_challenge_method", "S256");
  googleAuthUrl.searchParams.set("access_type", "online");
  googleAuthUrl.searchParams.set(
    "prompt",
    mode === "signup" ? "consent select_account" : "select_account"
  );

  const txToken = createSignedToken(
    {
      state,
      codeVerifier,
      next: nextPath,
      mode,
    },
    OAUTH_TX_MAX_AGE_SECONDS
  );

  const response = NextResponse.redirect(googleAuthUrl);
  response.cookies.set(OAUTH_TX_COOKIE_NAME, txToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: OAUTH_TX_MAX_AGE_SECONDS,
  });

  return response;
}
