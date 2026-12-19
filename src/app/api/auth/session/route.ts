import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getGoogleOAuthConfig,
  SESSION_COOKIE_NAME,
  verifySignedToken,
  type AuthUser,
} from "@/lib/auth-server";

interface SessionPayload {
  user: AuthUser;
}

export async function GET() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySignedToken<SessionPayload>(rawToken);
  const { isConfigured } = getGoogleOAuthConfig();

  return NextResponse.json(
    {
      user: session?.user ?? null,
      providers: {
        googleOAuth: isConfigured,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
