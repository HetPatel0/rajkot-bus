"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, MessageCircle, Share2 } from "lucide-react";
import { getMessages, type Lang } from "@/lib/i18n";
import { buildWhatsAppUrl } from "@/lib/share";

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
  const rootRef = useRef<HTMLDivElement>(null);
  const t = getMessages(lang).share;

  useEffect(() => {
    if (!open) return;
    function onOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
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
            ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
            : "inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2 text-[11.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
        }
      >
        <Share2 className={iconOnly ? "h-3.5 w-3.5" : "h-3 w-3"} strokeWidth={1.75} />
        {!iconOnly && <span>{t.button}</span>}
      </button>

      {open && (
        <div
          role="menu"
          className={`animate-sheet-in absolute top-full z-50 mt-1.5 w-44 rounded-lg border border-line bg-surface p-1 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.22)] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <a
            role="menuitem"
            href={buildWhatsAppUrl(text)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle"
          >
            <MessageCircle className="h-3.5 w-3.5 text-brts-text" strokeWidth={1.9} />
            <span>{t.whatsapp}</span>
          </a>
          <button
            role="menuitem"
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[12.5px] font-medium text-ink transition hover:bg-surface-subtle"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-brts-text" strokeWidth={2} />
                <span>{t.copied}</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-muted" strokeWidth={1.9} />
                <span>{t.copyLink}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
