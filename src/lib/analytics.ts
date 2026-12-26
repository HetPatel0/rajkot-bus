import type { PlanTimeMode } from "./share";
import type { TripModeFilter, TripSortMode } from "./transit";

type AnalyticsProps = Record<string, string | number | boolean | null>;
type AnalyticsEmitter = (name: string, props: AnalyticsProps) => void;

const defaultEmitter: AnalyticsEmitter = (name, props) => {
  void import("@vercel/analytics")
    .then(({ track }) => {
      track(name, props);
    })
    .catch(() => {
      // Never let analytics failures, ad-blockers, or offline errors affect UX
    });
};

let emitter: AnalyticsEmitter = defaultEmitter;
let lastSearchKey = "";
let lastNoResultsKey = "";
let lastRouteKey = "";
let lastStopKey = "";
let searchTimer: ReturnType<typeof setTimeout> | null = null;

function safeEmit(name: string, props: AnalyticsProps): void {
  if (typeof window === "undefined") return;
  try {
    emitter(name, props);
  } catch {
    // Never let analytics failures, ad-blockers, or offline errors affect UX
  }
}

export function trackTripSearch(args: {
  from: string;
  to: string;
  mode: PlanTimeMode;
  filter: TripModeFilter;
  sort: TripSortMode;
  resultCount: number;
  hasTwoTransfer: boolean;
  debounceMs?: number;
}): void {
  const {
    from,
    to,
    mode,
    filter,
    sort,
    resultCount,
    hasTwoTransfer,
    debounceMs = 600,
  } = args;
  if (!from || !to) return;

  const searchKey = `${from}|${to}|${mode}|${filter}|${sort}|${resultCount}|${hasTwoTransfer ? 1 : 0}`;
  const noResultsKey = `${from}|${to}|${mode}|${filter}`;

  if (searchTimer !== null) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }

  const flush = () => {
    searchTimer = null;
    if (searchKey !== lastSearchKey) {
      lastSearchKey = searchKey;
      safeEmit("trip_search", {
        from,
        to,
        mode,
        filter,
        sort,
        resultCount,
        hasTwoTransfer,
      });
    }
    if (resultCount === 0 && noResultsKey !== lastNoResultsKey) {
      lastNoResultsKey = noResultsKey;
      safeEmit("trip_no_results", { from, to, mode, filter });
    }
  };

  if (debounceMs <= 0) {
    flush();
  } else {
    searchTimer = setTimeout(flush, debounceMs);
  }
}

export function cancelPendingTripSearch(): void {
  if (searchTimer !== null) {
    clearTimeout(searchTimer);
    searchTimer = null;
  }
}

export function trackRouteView(args: { short: string; type: "BRTS" | "RMTS" }): void {
  const key = `${args.short}|${args.type}`;
  if (key === lastRouteKey) return;
  lastRouteKey = key;
  safeEmit("route_view", { short: args.short, type: args.type });
}

export function trackStopView(args: { name: string }): void {
  if (!args.name || args.name === lastStopKey) return;
  lastStopKey = args.name;
  safeEmit("stop_view", { name: args.name });
}

/** Test-only helper to swap the emitter and reset dedupe state. */
export function _configureAnalyticsForTest(customEmitter?: AnalyticsEmitter): void {
  cancelPendingTripSearch();
  emitter = customEmitter ?? defaultEmitter;
  lastSearchKey = "";
  lastNoResultsKey = "";
  lastRouteKey = "";
  lastStopKey = "";
}
