"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("Rajkot Bus route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-12 text-ink">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 text-center shadow-[0_8px_24px_-12px_rgba(0,0,0,0.18)]">
        <h1 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
          Something went wrong
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          An unexpected error occurred while loading Rajkot Bus. Try again or
          refresh the page.
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-[11px] text-faint">
            Ref: {error.digest}
          </p>
        )}
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex h-9 items-center gap-1.5 rounded-md bg-ink px-4 text-[12.5px] font-medium text-surface transition hover:opacity-90"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Try again
        </button>
      </div>
    </main>
  );
}
