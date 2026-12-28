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
import { getMessages, type Lang } from "@/lib/i18n";
import { PROJECT } from "@/lib/project";
import { formatFeedDate, type TransitMeta } from "@/lib/transit";

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
  meta: TransitMeta | null;
  lang: Lang;
}

export function AboutDialog({ open, onClose, meta, lang }: AboutDialogProps) {
  const [appUrl, setAppUrl] = useState<string>(PROJECT.siteUrl);
  const [copied, setCopied] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const t = getMessages(lang).about;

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
    : t.currentDeployment;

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
        aria-label={t.closeDialogAria}
        onClick={onClose}
        className="animate-backdrop-in fixed inset-0 bg-ink/25 backdrop-blur-[2px]"
      />

      {/* Panel */}
      <div
        data-lenis-prevent
        className="animate-sheet-in relative z-10 w-full max-w-[440px] max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-2xl sm:rounded-xl border border-line bg-surface shadow-[0_20px_50px_-12px_rgba(0,0,0,0.28)]"
      >
        {/* Subtle bottom-sheet grab handle on mobile */}
        <div className="flex justify-center pt-2 sm:hidden" aria-hidden="true">
          <span className="h-1 w-9 rounded-full bg-line-strong" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-3.5 sm:py-4">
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
              <p className="text-xs text-faint">{t.subtitle}</p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary */}
        <div className="px-5 py-4 border-b border-line">
          <p className="text-[13px] leading-relaxed text-ink-secondary">
            {t.summary}
          </p>
        </div>

        {/* Links */}
        <div className="divide-y divide-line border-b border-line">
          {/* App link row */}
          <div className="flex items-center justify-between gap-3 px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Globe className="h-4 w-4 shrink-0 text-faint" />
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-ink">{t.appLink}</div>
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
                    className="inline-flex h-9 lg:h-7 items-center gap-1 rounded-md border border-line bg-surface px-3 lg:px-2.5 text-[12px] lg:text-[11.5px] font-medium text-ink-secondary transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 lg:h-3 lg:w-3 text-brts-text" />
                        {t.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 lg:h-3 lg:w-3" />
                        {t.copy}
                      </>
                    )}
                  </button>
                  <a
                    href={appUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t.openLinkAria}
                    className="inline-flex h-9 w-9 lg:h-7 lg:w-7 items-center justify-center rounded-md border border-line text-muted transition hover:border-line-strong hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
                  >
                    <ArrowUpRight className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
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
                  <span>{t.githubTitle}</span>
                  <span className="inline-flex items-center gap-0.5 rounded-[4px] bg-amber-soft px-1.5 py-px text-[10.5px] font-medium text-amber-ink">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    {t.star}
                  </span>
                </div>
                <div className="truncate font-mono text-[11.5px] text-muted">
                  {t.githubSubtitle(PROJECT.repoLabel)}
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
                  {t.gtfsTitle}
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
              <dt className="text-muted">{t.routes}</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.routeCount.toLocaleString()}
                <span className="font-normal text-faint"> {t.brtsRmtsParen}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">{t.stops}</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.stopCount.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">{t.dailyTrips}</dt>
              <dd className="tabular-nums font-medium text-ink">
                {meta.tripCount.toLocaleString()}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">{t.feedWindow}</dt>
              <dd className="tabular-nums font-medium text-ink">
                {formatFeedDate(meta.feedStart, lang)} – {formatFeedDate(meta.feedEnd, lang)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-muted">{t.liveGps}</dt>
              <dd className="text-ink-secondary">{t.scheduledOnly}</dd>
            </div>
          </dl>
        )}

        {/* Footer credits */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-canvas px-5 py-3 pb-safe sm:pb-3 text-[11.5px] text-muted">
          <span>
            {t.by}{" "}
            <a
              href={PROJECT.authorUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink hover:underline"
            >
              {PROJECT.author}
            </a>{" "}
            · {t.licenseLabel(PROJECT.license)}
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
