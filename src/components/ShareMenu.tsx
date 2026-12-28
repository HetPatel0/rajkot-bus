"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, MessageCircle, Share2, ExternalLink } from "lucide-react";
import { getMessages, type Lang } from "@/lib/i18n";
import {
  buildFacebookShareUrl,
  buildTwitterShareUrl,
  buildWhatsAppUrl,
} from "@/lib/share";

interface ShareMenuProps {
  url: string;
  text: string;
  lang: Lang;
  /** Compact icon-only trigger (used on tight detail headers). */
  iconOnly?: boolean;
  align?: "left" | "right";
}

export function ShareMenu({
  url,
  text,
  lang,
  iconOnly = false,
  align = "right",
}: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const t = getMessages(lang).share;

  useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function"
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    function onOutside(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1200);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }

  async function handleNativeShare() {
    try {
      await navigator.share({
        title: "Rajkot Bus",
        text: text.replace(url, "").trim(),
        url,
      });
      setOpen(false);
    } catch {
      // User dismissed share sheet or share unavailable
    }
  }

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t.ariaLabel}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t.button}
        className={
          iconOnly
            ? "flex h-10 w-10 lg:h-8 lg:w-8 shrink-0 items-center justify-center rounded-md border border-line text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
            : "inline-flex h-9 lg:h-7 items-center gap-1.5 lg:gap-1 rounded-md border border-line bg-surface px-2.5 lg:px-2 text-[12px] lg:text-[11.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
        }
      >
        <Share2 className={iconOnly ? "h-4 w-4 lg:h-3.5 lg:w-3.5" : "h-3.5 w-3.5 lg:h-3 lg:w-3"} strokeWidth={1.75} />
        {!iconOnly && <span>{t.button}</span>}
      </button>

      {open && (
        <div
          role="menu"
          className={`animate-sheet-in absolute top-full z-50 mt-1.5 w-52 lg:w-48 rounded-lg border border-line bg-surface p-1 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <a
            role="menuitem"
            href={buildWhatsAppUrl(text)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] lg:min-h-0 w-full items-center gap-2 rounded-md px-3 lg:px-2.5 py-2.5 lg:py-2 text-[13px] lg:text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle active:bg-surface-hover"
          >
            <MessageCircle className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-brts-text" strokeWidth={1.9} />
            <span>{t.whatsapp}</span>
          </a>
          <a
            role="menuitem"
            href={buildTwitterShareUrl(text, url)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] lg:min-h-0 w-full items-center gap-2 rounded-md px-3 lg:px-2.5 py-2.5 lg:py-2 text-[13px] lg:text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle active:bg-surface-hover"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 shrink-0 fill-current text-ink-secondary"
            >
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
            <span>{t.twitter}</span>
          </a>
          <a
            role="menuitem"
            href={buildFacebookShareUrl(url, text)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] lg:min-h-0 w-full items-center gap-2 rounded-md px-3 lg:px-2.5 py-2.5 lg:py-2 text-[13px] lg:text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle active:bg-surface-hover"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4 lg:h-3.5 lg:w-3.5 shrink-0 fill-current text-rmts-text"
            >
              <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
            </svg>
            <span>{t.facebook}</span>
          </a>
          <div className="my-1 border-t border-line" />
          <button
            role="menuitem"
            type="button"
            onClick={handleCopy}
            className="flex min-h-[44px] lg:min-h-0 w-full items-center gap-2 rounded-md px-3 lg:px-2.5 py-2.5 lg:py-2 text-left text-[13px] lg:text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle active:bg-surface-hover"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-brts-text" strokeWidth={2} />
                <span>{t.copied}</span>
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-muted" strokeWidth={1.9} />
                <span>{t.copyLink}</span>
              </>
            )}
          </button>
          {canNativeShare && (
            <button
              role="menuitem"
              type="button"
              onClick={handleNativeShare}
              className="flex min-h-[44px] lg:min-h-0 w-full items-center gap-2 rounded-md px-3 lg:px-2.5 py-2.5 lg:py-2 text-left text-[13px] lg:text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle active:bg-surface-hover"
            >
              <ExternalLink className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-muted" strokeWidth={1.9} />
              <span>{t.more}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
