"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { toast } from "sonner";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { AuthUser } from "@/lib/auth-server";

export type AuthModalMode = "login" | "signup";

export interface AuthActionResult {
  ok: boolean;
  reason?: "not_configured" | "error";
  message?: string;
}

interface SessionResponse {
  user: AuthUser | null;
  providers?: {
    googleOAuth?: boolean;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  providers: {
    googleOAuth: boolean;
    supabaseAuth: boolean;
  };
  isGoogleReady: boolean;
  isAuthModalOpen: boolean;
  authModalMode: AuthModalMode;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  setAuthModalMode: (mode: AuthModalMode) => void;
  signInWithGoogle: (
    mode?: AuthModalMode,
    nextPath?: string
  ) => Promise<AuthActionResult>;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const AUTH_CHANNEL_NAME = "kaamigo-auth-sync";

function mapSupabaseUser(sbUser: SupabaseUser): AuthUser {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const appMeta = (sbUser.app_metadata ?? {}) as Record<string, unknown>;

  const email = sbUser.email ?? "";
  const rawName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    (email ? email.split("@")[0] : "Kaamigo User");

  const firstName =
    (typeof meta.given_name === "string" && meta.given_name.trim()) ||
    rawName.split(/\s+/)[0] ||
    "Friend";

  const avatarUrl =
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    null;

  const isGoogle =
    appMeta.provider === "google" ||
    (Array.isArray(appMeta.providers) && appMeta.providers.includes("google"));

  return {
    id: sbUser.id,
    email,
    name: rawName,
    firstName,
    avatarUrl,
    provider: isGoogle ? "supabase_google" : "supabase_email",
    emailVerified: Boolean(sbUser.email_confirmed_at),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [serverUser, setServerUser] = useState<AuthUser | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<AuthUser | null>(null);
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("login");

  const welcomedAuthParamRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const user = serverUser ?? supabaseUser;

  const broadcastAuthUpdate = useCallback(() => {
    try {
      channelRef.current?.postMessage({ type: "REFRESH_AUTH" });
    } catch {
      // BroadcastChannel unavailable
    }
  }, []);

  const fetchServerSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as SessionResponse;
      setServerUser(data.user ?? null);
      setGoogleOAuthEnabled(Boolean(data.providers?.googleOAuth));
    } catch {
      // Keep existing state on transient error
    }
  }, []);

  const refreshSession = useCallback(async () => {
    await fetchServerSession();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      setSupabaseUser(
        data.session?.user ? mapSupabaseUser(data.session.user) : null
      );
    }
  }, [fetchServerSession]);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      await fetchServerSession();
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (mounted) {
          setSupabaseUser(
            data.session?.user ? mapSupabaseUser(data.session.user) : null
          );
        }
      }
      if (mounted) setIsLoading(false);
    }

    void hydrate();

    let unsubscribeSupabase: (() => void) | null = null;
    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        setSupabaseUser(session?.user ? mapSupabaseUser(session.user) : null);
      });
      unsubscribeSupabase = () => data.subscription.unsubscribe();
    }

    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === "REFRESH_AUTH") {
          void refreshSession();
        }
      };
    }

    return () => {
      mounted = false;
      unsubscribeSupabase?.();
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [fetchServerSession, refreshSession]);

  // Surface a crisp welcome toast once after Google OAuth redirect and clean the query param
  useEffect(() => {
    if (isLoading || welcomedAuthParamRef.current || typeof window === "undefined") {
      return;
    }

    const url = new URL(window.location.href);
    const authStatus = url.searchParams.get("auth");
    if (!authStatus) return;

    welcomedAuthParamRef.current = true;
    url.searchParams.delete("auth");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);

    if (user && (authStatus === "signed_in" || authStatus === "signed_up")) {
      toast.success(
        authStatus === "signed_up"
          ? `Welcome to Kaamigo, ${user.firstName}!`
          : `Signed in as ${user.name}`,
        {
          description: user.email,
        }
      );
      broadcastAuthUpdate();
    }
  }, [broadcastAuthUpdate, isLoading, user]);

  const openAuthModal = useCallback((mode: AuthModalMode = "login") => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  const signInWithGoogle = useCallback(
    async (
      mode: AuthModalMode = "login",
      nextPath?: string
    ): Promise<AuthActionResult> => {
      const targetNext =
        nextPath ||
        (typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/");

      // Priority 1: Direct Google OAuth 2.0 + PKCE via Next.js Route Handler
      if (googleOAuthEnabled) {
        const oauthUrl = `${window.location.origin}/api/auth/google?mode=${encodeURIComponent(
          mode
        )}&next=${encodeURIComponent(targetNext)}`;
        window.location.assign(oauthUrl);
        return { ok: true };
      }

      // Priority 2: Supabase Auth Google Provider
      if (isSupabaseConfigured && supabase) {
        const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          targetNext
        )}&mode=${encodeURIComponent(mode)}`;

        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo,
            queryParams: {
              prompt:
                mode === "signup" ? "consent select_account" : "select_account",
            },
          },
        });

        if (error) {
          toast.error("Google sign-in failed", { description: error.message });
          return { ok: false, reason: "error", message: error.message };
        }
        return { ok: true };
      }

      // Neither direct Google OAuth nor Supabase Auth env vars are configured yet
      return {
        ok: false,
        reason: "not_configured",
        message:
          "Add GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET (or Supabase Google Auth) in .env.local to activate live Google sign-in.",
      };
    },
    [googleOAuthEnabled]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          reason: "not_configured",
          message:
            "Configure Supabase env vars to enable email & password sign-in.",
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { ok: false, reason: "error", message: error.message };
      }

      if (data.user) {
        const mapped = mapSupabaseUser(data.user);
        setSupabaseUser(mapped);
        setIsAuthModalOpen(false);
        broadcastAuthUpdate();
        toast.success(`Welcome back, ${mapped.firstName}!`, {
          description: mapped.email,
        });
      }
      return { ok: true };
    },
    [broadcastAuthUpdate]
  );

  const signUpWithEmail = useCallback(
    async (
      fullName: string,
      email: string,
      password: string
    ): Promise<AuthActionResult> => {
      if (!isSupabaseConfigured || !supabase) {
        return {
          ok: false,
          reason: "not_configured",
          message:
            "Configure Supabase env vars to enable email & password sign-up.",
        };
      }

      const trimmedName = fullName.trim();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: trimmedName,
            given_name: trimmedName.split(/\s+/)[0] || trimmedName,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?mode=signup`,
        },
      });

      if (error) {
        return { ok: false, reason: "error", message: error.message };
      }

      if (data.session?.user) {
        const mapped = mapSupabaseUser(data.session.user);
        setSupabaseUser(mapped);
        setIsAuthModalOpen(false);
        broadcastAuthUpdate();
        toast.success(`Account created — welcome, ${mapped.firstName}!`);
        return { ok: true };
      }

      toast.success("Check your inbox to verify your email", {
        description: `We sent a confirmation link to ${email.trim()}.`,
      });
      setIsAuthModalOpen(false);
      return { ok: true };
    },
    [broadcastAuthUpdate]
  );

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network hiccup during logout
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setServerUser(null);
    setSupabaseUser(null);
    broadcastAuthUpdate();
    toast.info("Signed out", {
      description: "You can keep browsing as a guest or sign back in anytime.",
    });
  }, [broadcastAuthUpdate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      providers: {
        googleOAuth: googleOAuthEnabled,
        supabaseAuth: isSupabaseConfigured,
      },
      isGoogleReady: googleOAuthEnabled || isSupabaseConfigured,
      isAuthModalOpen,
      authModalMode,
      openAuthModal,
      closeAuthModal,
      setAuthModalMode,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      refreshSession,
    }),
    [
      authModalMode,
      closeAuthModal,
      googleOAuthEnabled,
      isAuthModalOpen,
      isLoading,
      openAuthModal,
      refreshSession,
      signInWithEmail,
      signInWithGoogle,
      signOut,
      signUpWithEmail,
      user,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider />");
  }
  return ctx;
}
