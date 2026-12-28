"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { getMessages, type Lang } from "@/lib/i18n";

const DISMISS_STORAGE_KEY = "rajkot-bus:install-dismissed:v1";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type PromptKind = "android" | "ios" | null;

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isWebKit = /WebKit/i.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  return isIos && isWebKit && !isOtherBrowser;
}

interface InstallPromptProps {
  lang: Lang;
}

export function InstallPrompt({ lang }: InstallPromptProps) {
  const [kind, setKind] = useState<PromptKind>(null);
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const t = getMessages(lang).install;

  useEffect(() => {
    if (isStandaloneMode()) return;

    try {
      if (localStorage.getItem(DISMISS_STORAGE_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setKind("android");
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setKind(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    if (isIosSafari()) {
      setKind("ios");
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (!kind) return null;

  const dismiss = () => {
    setKind(null);
    setDeferredPrompt(null);
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setKind(null);
      }
    } catch {
      // ignore aborted prompt
    } finally {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="border-t border-line bg-surface-subtle/70 px-4 py-2.5 sm:px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface text-brts-text">
            {kind === "android" ? (
              <Download className="h-3.5 w-3.5" strokeWidth={1.85} />
            ) : (
              <Share className="h-3.5 w-3.5" strokeWidth={1.85} />
            )}
          </span>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-ink">{t.title}</div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
              {kind === "android" ? t.androidBody : t.iosBody}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {kind === "android" && (
            <button
              type="button"
              onClick={handleInstall}
              className="h-9 lg:h-7 rounded-md bg-ink px-3 lg:px-2.5 text-[12px] lg:text-[11.5px] font-medium text-surface transition hover:opacity-90 active:opacity-80"
            >
              {t.button}
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            aria-label={t.dismissAria}
            className="flex h-9 w-9 lg:h-7 lg:w-7 items-center justify-center rounded-md text-faint transition hover:bg-surface-hover hover:text-ink active:bg-surface-hover"
          >
            <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
