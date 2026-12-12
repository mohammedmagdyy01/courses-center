import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl } from "./lib/api-url";

const publicPaths = new Set(["/", "/login", "/register", "/verify-email", "/forgot-password", "/reset-password", "/accept-admin-invite"]);
const apiBaseUrl = getApiBaseUrl(process.env.NEXT_PUBLIC_API_URL, process.env.NODE_ENV);

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (publicPaths.has(pathname)) return NextResponse.next();

  const cookie = request.headers.get("cookie");
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);

  if (!request.cookies.has("accessToken") || !cookie) return NextResponse.redirect(loginUrl);

  let role: string;
  try {
    const response = await fetch(`${apiBaseUrl}/auth/me`, {
      headers: { cookie },
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.redirect(loginUrl);
    const payload = await response.json() as { user?: { role?: string; mustChangePassword?: boolean } };
    if (!payload.user?.role) return NextResponse.redirect(loginUrl);
    role = payload.user.role;
    if (payload.user.mustChangePassword && pathname !== "/change-password") {
      return NextResponse.redirect(new URL("/change-password", request.url));
    }
    if (!payload.user.mustChangePassword && pathname === "/change-password") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  } catch {
    return NextResponse.redirect(loginUrl);
  }

  if (pathname.startsWith("/admin") && role !== "ADMIN") return NextResponse.redirect(new URL("/dashboard", request.url));
  const isTrainerWorkspace = pathname === "/trainer" || pathname.startsWith("/trainer/");
  if (isTrainerWorkspace && role !== "TRAINER" && role !== "ADMIN") return NextResponse.redirect(new URL("/dashboard", request.url));

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};