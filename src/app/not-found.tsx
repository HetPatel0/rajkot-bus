import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-5 py-12 text-ink">
      <div className="w-full max-w-sm rounded-xl border border-line bg-surface p-6 text-center">
        <div className="mx-auto mb-3 flex w-fit items-center gap-2">
          <BrandMark />
          <span className="text-[14px] font-semibold tracking-[-0.025em]">
            Rajkot Bus
          </span>
        </div>
        <h1 className="text-[16px] font-semibold tracking-[-0.02em]">
          Page not found
        </h1>
        <p className="mt-1.5 text-[13px] text-muted">
          This route does not exist. Head back to plan your bus journey.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-9 items-center rounded-md bg-ink px-4 text-[12.5px] font-medium text-surface transition hover:opacity-90"
        >
          Go to trip planner
        </Link>
      </div>
    </main>
  );
}
