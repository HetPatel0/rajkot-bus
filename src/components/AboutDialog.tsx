"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Database,
  Github,
  Globe,
  Star,
  X,
} from "lucide-react";
import { PROJECT } from "@/lib/project";
import { formatFeedDate, type TransitMeta } from "@/lib/transit";

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  meta: TransitMeta | null;
}

export function AboutDialog({ open, onClose, meta }: AboutDialogProps) {
  const [appUrl, setAppUrl] = useState<string>(PROJECT.siteUrl);
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    if (!PROJECT.siteUrl && typeof window !== "undefined") {
      setAppUrl(window.location.origin);
    }

    const prevActive = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prevActive?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const displayAppUrl = appUrl
    ? appUrl.replace(/^https?:\/\//, "")
    : "Current deployment";

  async function handleCopy() {
    if (!appUrl) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-dialog-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close about dialog"
        onClick={onClose}
        className="animate-backdrop-in fixed inset-0 bg-ink/25 backdrop-blur-[2px]"
      />

      {/* Panel */}
      <div
        data-lenis-prevent
        className="animate-sheet-in relative z-10 w-full max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-line bg-surface shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6 shrink-0 rounded-[6px] dark:ring-1 dark:ring-white/15"
            >
              <rect width="24" height="24" rx="6" fill="#111110" />
              <path
                d="M6.5 15.75C9.5 15.75 9.75 8.25 13.25 8.25H17.5"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="6.5" cy="15.75" r="1.9" fill="#ffffff" />
              <circle cx="17.5" cy="8.25" r="1.9" fill="#0d9488" />
            </svg>
            <div>
              <h2
                id="about-dialog-title"
                className="text-[15px] font-semibold tracking-[-0.02em] text-ink"
              >
                {PROJECT.name}
              </h2>
              <p className="text-xs text-faint">RMTS &amp; BRTS city transit guide</p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary */}
        <div className="px-5 py-4 border-b border-line">
          <p className="text-[13px] leading-relaxed text-ink-secondary">
            {PROJECT.tagline} Built as a fast, static web app with no accounts,
            ads, or backend tracking.
          </p>
        </div>

        {/* Links */}
        <div className="divide-y divide-line border-b border-line">
          {/* App link row */}
          <div className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Globe className="h-4 w-4 shrink-0 text-faint" />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-ink">App link</div>
                <div className="truncate font-mono text-[11.5px] text-muted">
                  {displayAppUrl}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {appUrl && (
                <>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[11.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3 w-3 text-brts-text" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open app link in new tab"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-line text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </>
              )}
            </div>
          </div>

          {/* GitHub repo row */}
          <a
            href={PROJECT.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="group flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-surface-subtle/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Github className="h-4 w-4 shrink-0 text-faint" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
                  <span>Source code on GitHub</span>
                  <span className="inline-flex items-center gap-0.5 rounded-[4px] bg-amber-soft px-1.5 py-px text-[10.5px] font-medium text-amber-ink">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    Star
                  </span>
                </div>
                <div className="truncate font-mono text-[11.5px] text-muted">
                  {PROJECT.repoLabel} · give it a star if useful
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-faint transition group-hover:text-ink" />
          </a>

          {/* GTFS dataset row */}
          <a
            href={PROJECT.dataSourceUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between gap-3 px-5 py-3 transition hover:bg-surface-subtle/70"
          >
            <div className="flex min-w-0 items-center gap-3">
              <Database className="h-4 w-4 shrink-0 text-faint" />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-ink">
                  Schedule data (GTFS)
                </div>
                <div className="truncate font-mono text-[11.5px] text-muted">
                  {PROJECT.dataSourceName} · {PROJECT.mobilityDbId}
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-faint" />
          </a>
        </div>

        {/* Network facts */}
        {meta && (
          <dl className="divide-y divide-line border-b border-line px-5 text-[12.5px]">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">Routes</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.routeCount.toLocaleString()}
                <span className="font-normal text-faint"> (BRTS &amp; RMTS)</span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">Stops</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.stopCount.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">Daily trips</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.tripCount.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">Feed window</dt>
              <dd className="tabular-nums font-medium text-ink">
                {formatFeedDate(meta.feedStart)} – {formatFeedDate(meta.feedEnd)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">Live bus GPS</dt>
              <dd className="text-ink-secondary">Scheduled times only</dd>
            </div>
          </dl>
        )}

        {/* Footer credits */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-canvas px-5 py-3 text-[11.5px] text-muted">
          <span>
            By{" "}
            <a
              href={PROJECT.authorUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink hover:underline"
            >
              {PROJECT.author}
            </a>{" "}
            · {PROJECT.license} License
          </span>
          <a
            href={PROJECT.mobilityDbUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink hover:underline"
          >
            Mobility Database
          </a>
        </div>
      </div>
    </div>
  );
}
