import { auth } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/clerk-config";

/**
 * Returns the authenticated Clerk user id for API routes.
 * - Clerk configured: session is required; returns its userId (or null).
 * - Clerk not configured in production: null (routes refuse — no anonymous
 *   profile access on the live deployment).
 * - Clerk not configured in development: falls back to the caller-supplied
 *   id so local testing without Clerk keys still works.
 */
export async function resolveClerkUserId(
  suppliedId?: string | null
): Promise<string | null> {
  if (isClerkConfigured()) {
    const { userId } = await auth();
    return userId ?? null;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return suppliedId?.trim() || null;
}
