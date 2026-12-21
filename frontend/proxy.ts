import { NextResponse, type NextRequest } from "next/server";

type PortalRole = "patient" | "doctor" | "pharmacist" | "admin";

const ROLE_HOME: Record<PortalRole, string> = {
  patient: "/patient/dashboard",
  doctor: "/doctor/dashboard",
  pharmacist: "/pharmacy/dashboard",
  admin: "/admin/dashboard",
};

const ROUTE_ROLE_PREFIXES: Array<{ prefix: string; role: PortalRole }> = [
  { prefix: "/patient", role: "patient" },
  { prefix: "/doctor", role: "doctor" },
  { prefix: "/pharmacy", role: "pharmacist" },
  { prefix: "/admin", role: "admin" },
];

const LEGACY_PREFIX_REDIRECTS: Array<{ from: string; to: string }> = [
  { from: "/patients", to: "/patient" },
  { from: "/doctors", to: "/doctor" },
  { from: "/pharmacists", to: "/pharmacy" },
  { from: "/pharmacies", to: "/pharmacy" },
  { from: "/admins", to: "/admin" },
];

interface JwtPayload {
  exp?: number;
  realm_access?: { roles?: string[] };
}

function decodeJwtPayload(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

function extractRole(payload: JwtPayload): PortalRole | null {
  const roles = payload.realm_access?.roles ?? [];
  for (const candidate of ["admin", "doctor", "pharmacist", "patient"] as const) {
    if (roles.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const legacy = LEGACY_PREFIX_REDIRECTS.find(
    (r) => pathname === r.from || pathname.startsWith(`${r.from}/`),
  );
  if (legacy) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.replace(legacy.from, legacy.to);
    return NextResponse.redirect(url);
  }

  const matched = ROUTE_ROLE_PREFIXES.find((item) => pathname.startsWith(item.prefix));
  if (!matched) {
    return NextResponse.next();
  }

  const rawToken = request.cookies.get("hb_access_token")?.value;
  if (!rawToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const payload = decodeJwtPayload(decodeURIComponent(rawToken));
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload || !payload.exp || payload.exp <= nowSec) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    const res = NextResponse.redirect(loginUrl);
    res.cookies.delete("hb_access_token");
    return res;
  }

  const role = extractRole(payload);
  if (!role) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (role !== matched.role) {
    return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/patient/:path*",
    "/doctor/:path*",
    "/pharmacy/:path*",
    "/admin/:path*",
    "/patients/:path*",
    "/doctors/:path*",
    "/pharmacists/:path*",
    "/pharmacies/:path*",
    "/admins/:path*",
  ],
};
