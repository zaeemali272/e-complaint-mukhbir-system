import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { isClerkConfigured } from "@/lib/clerk-config";

const isProtectedRoute = createRouteMatcher([
  "/onboarding(.*)",
  "/auth-check(.*)",
  "/dashboard(.*)",
  "/verify-otp(.*)",
]);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  // Everyone (citizens + assigned staff) signs in through Clerk: password, then email OTP.
  // Legacy staff_session cookies from the old username/password login are
  // still honoured until expiry. Presence of the cookie lets the page
  // load; the cookie signature and profile are verified server-side by
  // /api/users/me and every API route.
  const hasStaffSession = Boolean(req.cookies.get("staff_session")?.value);
  if (hasStaffSession && isProtectedRoute(req)) {
    if (req.nextUrl.pathname.startsWith("/onboarding")) {
      return NextResponse.redirect(new URL("/dashboard", req.url));
    }
    return NextResponse.next();
  }
  if (!isClerkConfigured()) {
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
