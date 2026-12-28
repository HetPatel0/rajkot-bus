"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";

interface MapCaptionOverlayProps {
  caption: string;
  showBackToAllBuses: boolean;
  showReset: boolean;
  backLabel: string;
  resetAriaLabel: string;
  onReset: () => void;
  variant: "mobile" | "desktop";
}

export function MapCaptionOverlay({
  caption,
  showBackToAllBuses,
  showReset,
  backLabel,
  resetAriaLabel,
  onReset,
  variant,
}: MapCaptionOverlayProps) {
  const isMobile = variant === "mobile";

  return (
    <div
      className={
        isMobile
          ? "pointer-events-none absolute left-[max(0.75rem,env(safe-area-inset-left,0px))] top-3 z-10 flex max-w-[calc(100%-9rem)] sm:max-w-[55%] items-center gap-1.5 rounded-md border border-line bg-surface/92 px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] backdrop-blur-md"
          : "pointer-events-none absolute left-3 top-3 z-10 flex max-w-[60%] items-center gap-2 rounded-md border border-line bg-surface/92 px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] backdrop-blur-md"
      }
    >
      {showBackToAllBuses && (
        <button
          type="button"
          onClick={onReset}
          className={
            isMobile
              ? "pointer-events-auto -my-1 -ml-1 inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold text-brts-text transition hover:bg-surface-subtle active:bg-surface-hover"
              : "pointer-events-auto inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] font-semibold text-brts-text transition hover:bg-surface-subtle"
          }
        >
          <ArrowLeft className={isMobile ? "h-3.5 w-3.5" : "h-3 w-3"} />
          {isMobile ? <span className="hidden sm:inline">{backLabel}</span> : backLabel}
        </button>
      )}
      <span className="truncate">{caption}</span>
      {showReset && (
        <button
          type="button"
          onClick={onReset}
          aria-label={resetAriaLabel}
          className={
            isMobile
              ? "pointer-events-auto -my-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
              : "pointer-events-auto shrink-0 text-muted transition hover:text-ink"
          }
        >
          <RotateCcw className={isMobile ? "h-3.5 w-3.5" : "h-3 w-3"} />
        </button>
      )}
    </div>
  );
}
