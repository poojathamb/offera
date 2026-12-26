import { createCsrfToken, verifyCsrfToken, csrfBinding } from "./lib/csrf.mjs";
import { NextResponse } from "next/server";

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const response = NextResponse.next();
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
  response.headers.set("X-DNS-Prefetch-Control", "off");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("Cross-Origin-Resource-Policy", "same-site");
  if (process.env.NODE_ENV === "production") response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if (pathname !== "/api/v1/auth/me" && request.method === "GET" && !(await verifyCsrfToken(request.cookies.get("dl_csrf")?.value, csrfBinding(request.cookies)))) response.cookies.set("dl_csrf", await createCsrfToken(csrfBinding(request.cookies)), {
    httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24,
  });
  const requestOrigin = request.headers.get("origin");
  const trustedOrigins = (process.env.TRUSTED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean);
  if (requestOrigin && trustedOrigins.includes(requestOrigin)) {
    response.headers.set("Access-Control-Allow-Origin", requestOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token");
    response.headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  }
  if (request.method === "OPTIONS") return response;
  response.headers.set("Content-Security-Policy", process.env.NODE_ENV === "production"
    ? "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline' https://checkout.razorpay.com; frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com; connect-src 'self' https:; upgrade-insecure-requests"
    : "default-src 'self' https:; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; connect-src 'self' https:;");

  const customerProtected = pathname === "/profile" || pathname === "/my-claims" || pathname === "/support";
  const merchantProtected = pathname.startsWith("/merchant") && !["/merchant/login", "/merchant/register"].includes(pathname);
  const adminProtected = pathname.startsWith("/admin") && pathname !== "/admin/login";
  if (customerProtected && !request.cookies.has("dl_customer_session")) {
    const url = new URL("/login", request.url); url.searchParams.set("returnTo", pathname + search); return NextResponse.redirect(url);
  }
  if (merchantProtected && !request.cookies.has("dl_merchant_session")) {
    const url = new URL("/merchant/login", request.url); url.searchParams.set("returnTo", pathname + search); return NextResponse.redirect(url);
  }
  if (adminProtected && !request.cookies.has("dl_admin_session")) return NextResponse.redirect(new URL("/admin/login", request.url));
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
