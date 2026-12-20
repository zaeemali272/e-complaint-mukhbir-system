"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "e-complaint-install-dismissed";

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator &&
      (window.navigator as { standalone?: boolean }).standalone === true)
  );
}

function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua);
  const safari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  return ios && safari;
}

/**
 * Registers the service worker and shows a dismissible install banner:
 * native prompt on Chromium (Android/desktop), Share-sheet hint on iOS Safari.
 */
const noopSubscribe = () => () => {};

export function PwaInstall() {
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  // Client-only eligibility (not installed, not previously dismissed).
  const eligible = useSyncExternalStore(
    noopSubscribe,
    () => !isStandalone() && localStorage.getItem(DISMISS_KEY) !== "1",
    () => false,
  );
  const showIosHint = useSyncExternalStore(
    noopSubscribe,
    () => isIosSafari(),
    () => false,
  );

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // PWA is progressive enhancement; ignore registration failures.
      });
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setDismissed(true);
      localStorage.setItem(DISMISS_KEY, "1");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!eligible || dismissed || (!installEvent && !showIosHint)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    setInstallEvent(null);
    if (choice.outcome === "accepted") {
      localStorage.setItem(DISMISS_KEY, "1");
      setDismissed(true);
    }
  };

  return (
    <div
      role="region"
      aria-label="Install app"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-gov-navy/20 bg-white p-3 shadow-lg sm:inset-x-6"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static PWA icon */}
      <img
        src="/icons/icon-192.png"
        alt=""
        width={44}
        height={44}
        className="h-11 w-11 shrink-0 rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-gov-navy">
          Install E-Complaint app
        </p>
        <p className="text-xs text-slate-600">
          {showIosHint && !installEvent ? (
            <>
              Tap <Share className="inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />{" "}
              Share, then &ldquo;Add to Home Screen&rdquo;.
            </>
          ) : (
            "Add the portal to your home screen for quick access."
          )}
        </p>
      </div>
      {installEvent && (
        <button
          type="button"
          onClick={install}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-gov-green px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-gov-green/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Install
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="shrink-0 rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gov-green"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
