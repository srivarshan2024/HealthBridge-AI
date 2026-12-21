"use client";

import { useCallback, useEffect, useState } from "react";
import {
  apiGetMe,
  apiLogin,
  apiLogout,
  clearSessionTokens,
  getAccessToken,
  type AuthUser,
} from "./api";

export type PortalRole = "patient" | "doctor" | "pharmacist" | "admin";
export type { AuthUser };

export function getStoredAccessToken(): string | null {
  return getAccessToken();
}

export function clearStoredSession(): void {
  clearSessionTokens();
}

export async function loginWithCredentials(
  email: string,
  password: string,
  totp?: string,
): Promise<{ accessToken: string; user: AuthUser }> {
  const res = await apiLogin(email, password, totp);
  return { accessToken: res.token, user: res.user };
}

export async function logoutSession(): Promise<void> {
  await apiLogout();
}

export function usePortalAuth(_expectedRole?: PortalRole) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    const stored = getAccessToken();
    if (!stored) {
      setToken(null);
      setUser(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const me = await apiGetMe(stored);
      setToken(stored);
      setUser(me);
    } catch (err) {
      clearSessionTokens();
      setToken(null);
      setUser(null);
      setError(err instanceof Error ? err.message : "Session expired");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const stored = getAccessToken();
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

    apiGetMe(stored)
      .then((me) => {
        if (!active) return;
        setToken(stored);
        setUser(me);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        clearSessionTokens();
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
