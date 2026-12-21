"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { loginWithCredentials, type PortalRole } from "@/lib/auth-context";

const ROLE_REDIRECT: Record<PortalRole, string> = {
  patient: "/patient/dashboard",
  doctor: "/doctor/dashboard",
  pharmacist: "/pharmacy/dashboard",
  admin: "/admin/dashboard",
};

const ROLE_PREFIX: Record<PortalRole, string> = {
  patient: "/patient",
  doctor: "/doctor",
  pharmacist: "/pharmacy",
  admin: "/admin",
};

function redirectAfterLogin(role: PortalRole): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return ROLE_REDIRECT[role];
  }
  const prefix = ROLE_PREFIX[role];
  return next === prefix || next.startsWith(`${prefix}/`) ? next : ROLE_REDIRECT[role];
}

const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL?.replace(/\/+$/, "") || "";
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "healthbridge";
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "healthbridge-web";

async function redirectToKeycloakOIDC() {
  const array = new Uint8Array(32);
  window.crypto.getRandomValues(array);
  const verifier = btoa(String.fromCharCode(...array))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  window.sessionStorage.setItem("hb_pkce_verifier", verifier);
  const redirectUri = `${window.location.origin}/auth/callback`;
  const authUrl = new URL(
    `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/auth`,
  );
  authUrl.searchParams.set("client_id", KEYCLOAK_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid profile email");
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");
  window.location.assign(authUrl.toString());
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { user } = await loginWithCredentials(email, password, totp);
      router.push(redirectAfterLogin(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          HealthBridge-AI
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Sign in to your portal</h1>
        <p className="mt-2 text-sm text-slate-600">
          Your role is verified on the server from your token. Doctors must provide their 6-digit
          TOTP authenticator code.
        </p>

        {KEYCLOAK_URL ? (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => void redirectToKeycloakOIDC()}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Continue with Keycloak SSO (OIDC)
            </button>
            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>or sign in with email</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="totp" className="block text-sm font-medium text-slate-700">
              Authenticator TOTP Code (Doctors only)
            </label>
            <input
              id="totp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totp}
              onChange={(e) => setTotp(e.target.value)}
              placeholder="6-digit code"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          New patient?{" "}
          <Link href="/signup" className="font-medium text-teal-700 hover:underline">
            Create an ABHA-linked account
          </Link>
        </p>
      </div>
    </main>
  );
}
