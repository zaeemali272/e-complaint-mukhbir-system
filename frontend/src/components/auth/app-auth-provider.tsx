"use client";

import React, { Suspense, createContext, useContext } from "react";
import {
  ClerkProvider,
  UserButton,
  useAuth,
  useClerk,
  useUser,
} from "@clerk/nextjs";
import { isClerkConfigured } from "@/lib/clerk-config";
import { clearDemoProfile } from "@/lib/mock-data";
import { markReturningVisitor } from "@/lib/returning-visitor";
import {
  isCurrentBrowserSession,
  markBrowserSessionActive,
  saveLastEmail,
} from "@/lib/browser-session";
import { usePathname, useRouter } from "next/navigation";
import { isOtpVerified } from "@/lib/otp-gate";

interface AppAuthState {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  fullName: string;
  email: string;
  isClerkActive: boolean;
  getToken: () => Promise<string | null>;
  signInDemo: () => void;
  signOutDemo: () => void;
}

const AppAuthContext = createContext<AppAuthState | null>(null);

const DEMO_SESSION_KEY = "ecomplaint_demo_signed_in";

function ClerkBackedAuthBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();
  const sessionCheckDone = React.useRef(false);

  React.useEffect(() => {
    if (!isLoaded || !isSignedIn || sessionCheckDone.current) return;
    sessionCheckDone.current = true;
    if (isCurrentBrowserSession()) {
      // Credentials were entered in this browser session (or it is the
      // same session continuing): keep the session, remember the email
      // for autofill, and mark returning-visitor for the homepage rule.
      markBrowserSessionActive();
      markReturningVisitor();
      const email = user?.primaryEmailAddress?.emailAddress;
      if (email) saveLastEmail(email);
    } else {
      // Clerk cookie survived a browser restart but no credentials were
      // entered this session: ask again (email prefilled on /sign-in).
      const email = user?.primaryEmailAddress?.emailAddress;
      if (email) saveLastEmail(email);
      markReturningVisitor();
      void signOut({ redirectUrl: "/sign-in" });
    }
  }, [isLoaded, isSignedIn, user, signOut]);

  // Keep last-used email fresh for sign-in autofill (user may load after
  // the session check above).
  React.useEffect(() => {
    const email = user?.primaryEmailAddress?.emailAddress;
    if (isLoaded && isSignedIn && email) saveLastEmail(email);
  }, [isLoaded, isSignedIn, user]);

  const value: AppAuthState = {
    isLoaded,
    isSignedIn: Boolean(isSignedIn),
    userId: userId ?? null,
    fullName: user?.fullName ?? "",
    email: user?.primaryEmailAddress?.emailAddress ?? "",
    isClerkActive: true,
    getToken: async () => {
      try {
        return await getToken();
      } catch {
        return null;
      }
    },
    signInDemo: () => {},
    signOutDemo: () => {},
  };

  return (
    <AppAuthContext.Provider value={value}>
      {/* usePathname() is runtime URL data: under cacheComponents it must
          sit inside <Suspense> or it blocks prerendering of every route
          (e.g. /sign-up on Vercel). The gate renders nothing, so a null
          fallback keeps the static shell fully prerenderable. */}
      <Suspense fallback={null}>
        <OtpGateRedirect />
      </Suspense>
      {children}
    </AppAuthContext.Provider>
  );
}

// Password + OTP gate: a session that has not completed the email OTP
// step this browser session cannot open protected pages.
function OtpGateRedirect() {
  const { isLoaded, isSignedIn, sessionId } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  React.useEffect(() => {
    if (!isLoaded || !isSignedIn || !sessionId) return;
    if (!isCurrentBrowserSession()) return; // sign-out path in bridge handles it
    const protectedPath =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/onboarding") ||
      pathname.startsWith("/auth-check");
    if (protectedPath && !isOtpVerified(sessionId)) {
      router.replace("/verify-otp");
    }
  }, [isLoaded, isSignedIn, sessionId, pathname, router]);

  return null;
}

function subscribeDemoStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("demo-auth-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("demo-auth-change", callback);
  };
}

function getDemoStorageSnapshot(): boolean {
  return window.localStorage.getItem(DEMO_SESSION_KEY) === "true";
}

function getDemoServerSnapshot(): boolean {
  return false;
}

function DemoBackedAuthProvider({ children }: { children: React.ReactNode }) {
  const signedIn = React.useSyncExternalStore(
    subscribeDemoStorage,
    getDemoStorageSnapshot,
    getDemoServerSnapshot
  );
  const router = useRouter();

  const signInDemo = () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DEMO_SESSION_KEY, "true");
      window.dispatchEvent(new Event("demo-auth-change"));
    }
    router.push("/auth-check");
  };

  const signOutDemo = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_SESSION_KEY);
      window.dispatchEvent(new Event("demo-auth-change"));
    }
    clearDemoProfile();
    router.push("/");
  };

  const value: AppAuthState = {
    isLoaded: true,
    isSignedIn: signedIn,
    userId: signedIn ? "demo_clerk_user_001" : null,
    fullName: signedIn ? "Arsal Irfan" : "",
    email: signedIn ? "demo.citizen@uet.edu.pk" : "",
    isClerkActive: false,
    getToken: async () => (signedIn ? "demo-jwt-token" : null),
    signInDemo,
    signOutDemo,
  };

  return (
    <AppAuthContext.Provider value={value}>{children}</AppAuthContext.Provider>
  );
}

export function AppAuthProvider({
  children,
  clerkConfigured,
}: {
  children: React.ReactNode;
  clerkConfigured?: boolean;
}) {
  const clerkActive = clerkConfigured ?? isClerkConfigured();

  if (clerkActive) {
    return (
      <ClerkProvider
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        signInFallbackRedirectUrl="/auth-check"
        signUpFallbackRedirectUrl="/auth-check"
      >
        <ClerkBackedAuthBridge>{children}</ClerkBackedAuthBridge>
      </ClerkProvider>
    );
  }

  return <DemoBackedAuthProvider>{children}</DemoBackedAuthProvider>;
}

export function useAppAuth(): AppAuthState {
  const ctx = useContext(AppAuthContext);
  if (!ctx) {
    throw new Error("useAppAuth must be used inside AppAuthProvider");
  }
  return ctx;
}

export function AppUserButton() {
  const { isClerkActive, isSignedIn, fullName, signOutDemo } = useAppAuth();

  if (!isSignedIn) return null;

  if (isClerkActive) {
    return <UserButton />;
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
        Demo Session: {fullName || "User"}
      </span>
      <button
        type="button"
        onClick={signOutDemo}
        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
      >
        Sign Out
      </button>
    </div>
  );
}
