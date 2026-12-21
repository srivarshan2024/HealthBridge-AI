"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiGetMe, setSessionTokens } from "@/lib/api";

const ROLE_REDIRECT = {
  patient: "/patient/dashboard",
  doctor: "/doctor/dashboard",
  pharmacist: "/pharmacy/dashboard",
  admin: "/admin/dashboard",
} as const;

const KEYCLOAK_URL = process.env.NEXT_PUBLIC_KEYCLOAK_URL?.replace(/\/+$/, "") || "";
const KEYCLOAK_REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "healthbridge";
const KEYCLOAK_CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "healthbridge-web";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const verifier = window.sessionStorage.getItem("hb_pkce_verifier");

    if (!code || !KEYCLOAK_URL || !verifier) {
      Promise.resolve().then(() => setError("Invalid OIDC callback parameters."));
      return;
    }

    const tokenUrl = `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: KEYCLOAK_CLIENT_ID,
      code,
      redirect_uri: `${window.location.origin}/auth/callback`,
      code_verifier: verifier,
    });

    fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("OIDC token exchange failed");
        const data = (await res.json()) as { access_token: string; refresh_token?: string };
        setSessionTokens(data.access_token, data.refresh_token);
        const me = await apiGetMe(data.access_token);
        router.replace(ROLE_REDIRECT[me.role]);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "OIDC authentication failed");
      });
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        {error ? <p className="text-red-700">{error}</p> : <p>Completing sign-in...</p>}
      </div>
    </main>
  );
}
