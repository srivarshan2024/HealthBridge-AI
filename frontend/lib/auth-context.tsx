"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api-client";

export type PortalRole = "patient" | "doctor" | "pharmacist" | "admin";

export interface AuthUser {
  user_id: string;
  role: PortalRole;
  name: string;
  abha_masked: string | null;
  aadhaar_verified: boolean;
  mfa_verified: boolean;
  is_verified_doctor: boolean;
  pharmacy_id: string | null;
  status: string;
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  role: PortalRole;
  name: string;
}

const ACCESS_KEY = "hb_access_token";
const REFRESH_KEY = "hb_refresh_token";

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACCESS_KEY);
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ACCESS_KEY);
  window.sessionStorage.removeItem(REFRESH_KEY);
}

export async function loginWithCredentials(
  email: string,
  password: string,
  totp?: string,
): Promise<{ accessToken: string; user: AuthUser }> {
  const tok = await apiRequest<TokenResponse>("/api/v1/auth/login", {
    method: "POST",
    body: {
      email: email.trim(),
      password,
      totp: totp?.trim() ? totp.trim() : undefined,
    },
  });
  window.sessionStorage.setItem(ACCESS_KEY, tok.access_token);
  window.sessionStorage.setItem(REFRESH_KEY, tok.refresh_token);
  const me = await apiRequest<AuthUser>("/api/v1/me", { token: tok.access_token });
  return { accessToken: tok.access_token, user: me };
}

export async function logoutSession(): Promise<void> {
  const access = getStoredAccessToken();
  const refresh =
    typeof window !== "undefined" ? window.sessionStorage.getItem(REFRESH_KEY) : null;
  if (access && refresh) {
    try {
      await apiRequest("/api/v1/auth/logout", {
        method: "POST",
        token: access,
        body: { refresh_token: refresh },
      });
    } catch {
      // Ignore network errors during logout
    }
  }
  clearStoredSession();
}

export function usePortalAuth(_expectedRole?: PortalRole) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    const stored = getStoredAccessToken();
    if (!stored) {
      setToken(null);
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await apiRequest<AuthUser>("/api/v1/me", { token: stored });
      setToken(stored);
      setUser(me);
    } catch (err) {
      clearStoredSession();
      setToken(null);
      setUser(null);
      setError(err instanceof Error ? err.message : "Session expired");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const stored = getStoredAccessToken();
    if (!stored) {
      Promise.resolve().then(() => {
        if (!active) return;
        setToken(null);
        setUser(null);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    apiRequest<AuthUser>("/api/v1/me", { token: stored })
      .then((me) => {
        if (!active) return;
        setToken(stored);
        setUser(me);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        clearStoredSession();
        setToken(null);
        setUser(null);
        setError(err instanceof Error ? err.message : "Session expired");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { token, user, loading, error, refreshAuth };
}
