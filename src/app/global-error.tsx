"use client";

import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Rajkot Bus global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-12 text-ink antialiased">
        <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 text-center">
          <h1 className="text-base font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted">
            Rajkot Bus hit an unexpected error. Please reload to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 inline-flex h-9 items-center rounded-md bg-ink px-4 text-sm font-medium text-surface"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
