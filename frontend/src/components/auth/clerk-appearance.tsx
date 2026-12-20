/**
 * Clerk card themed to the government portal palette (navy primary,
 * matching radius). Note: Clerk's orange "Development mode" strip is
 * controlled by Clerk and only disappears on a production instance.
 */
export const clerkAppearance = {
  variables: {
    colorPrimary: "#0b2a4a",
    colorText: "#0f172a",
    colorTextSecondary: "#475569",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    borderRadius: "0.5rem",
    fontFamily: "inherit",
  },
  elements: {
    card: "shadow-xs border border-slate-200 rounded-xl",
    formButtonPrimary:
      "bg-[#0b2a4a] hover:bg-[#071e36] text-sm font-semibold normal-case",
    footerActionLink: "text-[#01411c] hover:text-[#013314] font-semibold",
  },
} as const;

export function AuthCardSkeleton({ label }: { label: string }) {
  return (
    <div
      className="w-full max-w-[400px] rounded-xl border border-slate-200 bg-white p-8 shadow-xs"
      role="status"
      aria-label={label}
    >
      <div className="mx-auto h-6 w-48 animate-pulse rounded bg-slate-200" />
      <div className="mx-auto mt-3 h-4 w-56 animate-pulse rounded bg-slate-100" />
      <div className="mt-8 h-11 animate-pulse rounded-md bg-slate-100" />
      <div className="mt-4 h-11 animate-pulse rounded-md bg-slate-100" />
      <div className="mt-4 h-11 animate-pulse rounded-md bg-slate-200" />
      <p className="mt-5 text-center text-sm text-slate-600">{label}</p>
    </div>
  );
}
