"use client";

import dynamic from "next/dynamic";
import type Lenis from "lenis";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BellRing,
  Github,
  Info,
  List,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Star,
  WifiOff,
  X,
} from "lucide-react";
import { LANG_STORAGE_KEY, getMessages, type Lang } from "@/lib/i18n";
import {
  buildReminderId,
  computeReminderLeadMin,
  createBusReminder,
  getNotificationPermission,
  loadActiveReminders,
  msUntilReminder,
  requestNotificationPermission,
  saveReminders,
  showReminderNotification,
  type BusReminder,
} from "@/lib/reminders";
import {
  buildSearchString,
  parseShareParams,
  type PlanTimeMode,
} from "@/lib/share";
import { localizeStopName } from "@/lib/stops-gu";
import { PROJECT } from "@/lib/project";
import {
  formatMinutes,
  getIstNowMinutes,
  getRoutesThroughStop,
  haversineMeters,
  hydrateDataset,
  resolveStopParam,
  type GeoStatus,
  type Itinerary,
  type RouteInfo,
  type Stop,
  type TransitDataset,
  type UserLocation,
} from "@/lib/transit";
import { InstallPrompt } from "./InstallPrompt";
import { LanguageToggle } from "./LanguageToggle";
import { PlanView, type SavedTrip } from "./PlanView";
import { ThemeToggle, type Theme } from "./ThemeToggle";
import type { MapSelection } from "./TransitMap";

function ViewLoadingFallback() {
  return (
    <div className="space-y-3 py-2" aria-hidden="true">
      <div className="h-10 w-full animate-pulse rounded-lg bg-surface-subtle" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-surface-subtle" />
      <div className="h-24 w-full animate-pulse rounded-xl bg-surface-subtle" />
    </div>
  );
}

const StopsView = dynamic(() => import("./StopsView").then((m) => m.StopsView), {
  loading: () => <ViewLoadingFallback />,
});

const RoutesView = dynamic(() => import("./RoutesView").then((m) => m.RoutesView), {
  loading: () => <ViewLoadingFallback />,
});

const AboutDialog = dynamic(() => import("./AboutDialog").then((m) => m.AboutDialog), {
  ssr: false,
});

function MapLoadingFallback() {
  const [fallbackLang, setFallbackLang] = useState<Lang>("en");
  useEffect(() => {
    if (document.documentElement.lang === "gu") setFallbackLang("gu");
  }, []);
  return (
    <div className="map-loading-grid flex h-full w-full items-center justify-center">
      <span className="rounded-md border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur-sm">
        {getMessages(fallbackLang).app.loadingMap}
      </span>
    </div>
  );
}

const TransitMap = dynamic(
  () =>
    import("./TransitMap")
      .then((m) => m.TransitMap)
      .catch((err) => {
        // Recover once if an open tab tries to lazy-load a chunk invalidated by a fresh deploy
        if (typeof window !== "undefined") {
          const key = "rajkot-bus:chunk-reload:v1";
          if (!sessionStorage.getItem(key)) {
            sessionStorage.setItem(key, "1");
            window.location.reload();
          }
        }
        throw err;
      }),
  {
    ssr: false,
    loading: () => <MapLoadingFallback />,
  }
);

type TabKey = "plan" | "stops" | "routes" | "map";

const FAV_STORAGE_KEY = "rajkot-bus:fav-stops:v1";
const RECENT_STORAGE_KEY = "rajkot-bus:recent-pairs:v1";
const SAVED_TRIPS_STORAGE_KEY = "rajkot-bus:saved-trips:v1";
const THEME_STORAGE_KEY = "rajkot-bus:theme:v1";

function BrandMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[22px] w-[22px] shrink-0 rounded-[5px] dark:ring-1 dark:ring-white/15"
    >
      <rect width="24" height="24" rx="5" fill="#111110" />
      <path
        d="M6.5 15.75C9.5 15.75 9.75 8.25 13.25 8.25H17.5"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="6.5" cy="15.75" r="2" fill="#ffffff" />
      <circle cx="17.5" cy="8.25" r="2" fill="#0d9488" />
    </svg>
  );
}

function SidebarSkeleton() {
  return (
    <div className="space-y-5 p-5 animate-pulse">
      <div className="space-y-2.5">
        <div className="h-4 w-24 rounded bg-surface-subtle" />
        <div className="h-[88px] w-full rounded-lg border border-line bg-surface-subtle/60" />
      </div>
      <div className="flex gap-2">
        <div className="h-5 w-28 rounded bg-surface-subtle" />
        <div className="h-5 w-28 rounded bg-surface-subtle" />
      </div>
      <div className="pt-3 space-y-0 border-t border-line">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between border-b border-line py-3.5"
          >
            <div className="h-3.5 w-36 rounded bg-surface-subtle" />
            <div className="h-3.5 w-10 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RajkotBusApp() {
  const [dataset, setDataset] = useState<TransitDataset | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [tab, setTab] = useState<TabKey>("plan");
  const [nowMin, setNowMin] = useState<number>(() => getIstNowMinutes());
  const [isOffline, setIsOffline] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>("light");
  const [lang, setLang] = useState<Lang>("en");
  const t = getMessages(lang);
  const railRef = useRef<HTMLElement>(null);
  const railContentRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const mapThemeApplyRef = useRef<((next: Theme) => void) | null>(null);

  // Sync theme and language state from initial DOM attributes (set by pre-hydration script)
  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setTheme(isDark ? "dark" : "light");
    if (document.documentElement.lang === "gu") {
      setLang("gu");
    }
  }, []);

  const handleToggleLang = useCallback((next: Lang) => {
    document.documentElement.lang = next;
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  // Lenis smooth scroll: lazy-load only on desktop with a fine pointer so mobile pays zero cost
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const mq = window.matchMedia("(min-width: 1024px) and (pointer: fine)");
    let lenis: Lenis | null = null;
    let cancelled = false;

    const mountLenis = () => {
      lenis?.destroy();
      lenis = null;
      lenisRef.current = null;

      if (mq.matches && railRef.current && railContentRef.current) {
        void import("lenis").then(({ default: LenisCtor }) => {
          if (cancelled || !mq.matches || !railRef.current || !railContentRef.current) return;
          lenis = new LenisCtor({
            wrapper: railRef.current,
            content: railContentRef.current,
            lerp: 0.14,
            smoothWheel: true,
            syncTouch: false,
            autoRaf: true,
          });
          lenisRef.current = lenis;
        });
      }
    };

    mountLenis();
    mq.addEventListener("change", mountLenis);

    return () => {
      cancelled = true;
      mq.removeEventListener("change", mountLenis);
      lenis?.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Scroll smoothly to top when switching top-level views
  useEffect(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (railRef.current) {
      railRef.current.scrollTop = 0;
    }
  }, [tab]);

  const handleToggleTheme = useCallback(
    (next: Theme, origin?: { x: number; y: number }) => {
      const apply = () => {
        document.documentElement.classList.toggle("dark", next === "dark");
        // Immediately recolor the live WebGL map BEFORE View Transition takes the "new" snapshot
        mapThemeApplyRef.current?.(next);
        setTheme(next);
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          // ignore
        }
        const meta = document.querySelector<HTMLMetaElement>("meta[name='theme-color']");
        if (meta) meta.content = next === "dark" ? "#111110" : "#ffffff";
      };

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const docWithVT = document as Document & {
        startViewTransition?: (cb: () => void) => { ready: Promise<void> };
      };

      if (docWithVT.startViewTransition && !prefersReduced && origin) {
        const endRadius = Math.hypot(
          Math.max(origin.x, window.innerWidth - origin.x),
          Math.max(origin.y, window.innerHeight - origin.y)
        );
        const transition = docWithVT.startViewTransition(apply);
        transition.ready
          .then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${origin.x}px ${origin.y}px)`,
                  `circle(${endRadius}px at ${origin.x}px ${origin.y}px)`,
                ],
              },
              {
                duration: 340,
                easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                pseudoElement: "::view-transition-new(root)",
              }
            );
          })
          .catch(() => {});
        return;
      }

      // Smooth CSS color-transition fallback
      if (!prefersReduced) {
        document.documentElement.classList.add("theme-transition");
        apply();
        window.setTimeout(() => {
          document.documentElement.classList.remove("theme-transition");
        }, 260);
      } else {
        apply();
      }
    },
    []
  );

  // Shared state so desktop split map always reflects the current view
  const [fromStop, setFromStop] = useState<Stop | null>(null);
  const [toStop, setToStop] = useState<Stop | null>(null);
  const [timeMode, setTimeMode] = useState<PlanTimeMode>("now");
  const [customTime, setCustomTime] = useState("09:00");
  const [selectedItinerary, setSelectedItinerary] = useState<Itinerary | null>(null);
  const [selectedStopIdx, setSelectedStopIdx] = useState<number | null>(null);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState<number | null>(null);
  const [selectedDirection, setSelectedDirection] = useState<number>(0);
  const [explicitMapSelection, setExplicitMapSelection] = useState<MapSelection | null>(null);
  const [showBrtsCorridor, setShowBrtsCorridor] = useState(false);
  const [showStopRoutesIdx, setShowStopRoutesIdx] = useState<number | null>(null);
  const [mobileMapVisited, setMobileMapVisited] = useState(false);
  const urlHydratedRef = useRef(false);

  const [userPos, setUserPos] = useState<UserLocation | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>({ kind: "none" });
  const [locating, setLocating] = useState(false);
  const [locateTick, setLocateTick] = useState(0);

  const [favorites, setFavorites] = useState<number[]>([]);
  const [recentPairs, setRecentPairs] = useState<Array<{ from: string; to: string }>>([]);
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [reminders, setReminders] = useState<BusReminder[]>([]);
  const [reminderNotice, setReminderNotice] = useState<{
    title: string;
    body: string;
    stopIdx?: number;
  } | null>(null);
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadDataset = useCallback(() => {
    setErrorDetail(null);
    fetch("/transit-data.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        setDataset(hydrateDataset(raw));
      })
      .catch((err) => setErrorDetail(err instanceof Error ? err.message : String(err)));
  }, []);

  const requestLocation = useCallback(
    (opts?: { flyTo?: boolean }) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setGeoStatus({ kind: "unsupported" });
        return;
      }
      setLocating(true);
      setGeoStatus({ kind: "checking" });
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: UserLocation = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setUserPos(next);
          setLocating(false);
          if (opts?.flyTo) {
            setLocateTick((n) => n + 1);
          }
          if (dataset) {
            let nearest = Infinity;
            for (const s of dataset.stops) {
              const d = haversineMeters(next.lat, next.lon, s.lat, s.lon);
              if (d < nearest) nearest = d;
            }
            setGeoStatus(
              nearest > 25000
                ? { kind: "sorted-far", meters: nearest }
                : { kind: "sorted-near" }
            );
          } else {
            setGeoStatus({ kind: "sorted-near" });
          }
        },
        () => {
          setLocating(false);
          setGeoStatus({ kind: "denied" });
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    },
    [dataset]
  );

  useEffect(() => {
    try {
      const savedFav = localStorage.getItem(FAV_STORAGE_KEY);
      if (savedFav) setFavorites(JSON.parse(savedFav));
      const savedRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (savedRecent) setRecentPairs(JSON.parse(savedRecent));
      const savedDaily = localStorage.getItem(SAVED_TRIPS_STORAGE_KEY);
      if (savedDaily) {
        const parsed = JSON.parse(savedDaily);
        if (Array.isArray(parsed)) setSavedTrips(parsed.slice(0, 8));
      }
      setReminders(loadActiveReminders(getIstNowMinutes()));
    } catch {
      // ignore storage errors
    }

    const updateOnline = () => setIsOffline(!navigator.onLine);
    updateOnline();
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          const warm = () => {
            const target = reg.active ?? navigator.serviceWorker.controller;
            if (!target) return;
            const entries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
            const urls = entries
              .map((e) => {
                try {
                  const u = new URL(e.name);
                  return u.origin === window.location.origin ? u.pathname : "";
                } catch {
                  return "";
                }
              })
              .filter((p) => p.startsWith("/_next/static/"));
            if (urls.length > 0) {
              target.postMessage({ type: "WARM_STATIC", urls });
            }
          };
          void navigator.serviceWorker.ready.then(() => {
            warm();
            window.setTimeout(warm, 2500);
          });
        })
        .catch(() => {});
    }

    loadDataset();

    const syncNowMin = () => {
      if (document.hidden) return;
      const next = getIstNowMinutes();
      setNowMin((prev) => (prev === next ? prev : next));
    };
    const timer = setInterval(syncNowMin, 30_000);
    document.addEventListener("visibilitychange", syncNowMin);

    // Warm up lazy chunks on idle on fast non-Save-Data connections (MapLibre only on desktop)
    const navConn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const slowConnection =
      Boolean(navConn?.saveData) ||
      navConn?.effectiveType === "slow-2g" ||
      navConn?.effectiveType === "2g";
    const winWithIdle = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    if (!slowConnection) {
      const warmChunks = () => {
        void import("./StopsView");
        void import("./RoutesView");
        if (isDesktop) void import("./TransitMap");
      };
      if (winWithIdle.requestIdleCallback) {
        idleId = winWithIdle.requestIdleCallback(warmChunks, { timeout: 1200 });
      } else {
        fallbackTimer = setTimeout(warmChunks, 600);
      }
    }

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", syncNowMin);
      if (idleId !== undefined && winWithIdle.cancelIdleCallback) {
        winWithIdle.cancelIdleCallback(idleId);
      }
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  // Track whether the mobile Map tab has ever been opened so WebGL stays alive once mounted
  useEffect(() => {
    if (tab === "map") setMobileMapVisited(true);
  }, [tab]);

  // Schedule local departure reminder timers while the app/PWA stays open
  useEffect(() => {
    if (reminders.length === 0) return;
    const timers: Array<ReturnType<typeof setTimeout>> = [];

    for (const rem of reminders) {
      const delayMs = msUntilReminder(rem);
      const timerId = setTimeout(() => {
        const curLang = langRef.current;
        const msg = getMessages(curLang).reminders;
        const stopLabel = localizeStopName(rem.stopName, curLang);
        const title = msg.firedTitle(rem.routeShort);
        const body = msg.firedBody(stopLabel, rem.leadMin, formatMinutes(rem.depMin));
        const targetUrl = `/?stop=${encodeURIComponent(rem.stopName)}`;

        void showReminderNotification(title, body, rem.id, targetUrl);
        setReminderNotice({ title, body, stopIdx: rem.stopIdx });
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(() => setReminderNotice(null), 15_000);

        setReminders((prev) => {
          const next = prev.filter((r) => r.id !== rem.id);
          saveReminders(next);
          return next;
        });
      }, delayMs);
      timers.push(timerId);
    }

    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, [reminders]);

  const showTransientNotice = useCallback((title: string, body: string, stopIdx?: number) => {
    setReminderNotice({ title, body, stopIdx });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setReminderNotice(null), 5500);
  }, []);

  const handleToggleReminder = useCallback(
    (args: {
      routeShort: string;
      routeType: "BRTS" | "RMTS";
      stopIdx: number;
      stopName: string;
      headsign: string;
      depMin: number;
      waitMin: number;
    }) => {
      const id = buildReminderId(args.routeShort, args.stopIdx, args.depMin);
      const exists = reminders.some((r) => r.id === id);
      if (exists) {
        setReminders((prev) => {
          const next = prev.filter((r) => r.id !== id);
          saveReminders(next);
          return next;
        });
        return;
      }

      const leadMin = computeReminderLeadMin(args.waitMin);
      if (leadMin === null) return;

      const reminder = createBusReminder({
        routeShort: args.routeShort,
        routeType: args.routeType,
        stopIdx: args.stopIdx,
        stopName: args.stopName,
        headsign: args.headsign,
        depMin: args.depMin,
        leadMin,
      });

      setReminders((prev) => {
        const next = [reminder, ...prev.filter((r) => r.id !== reminder.id)].slice(0, 12);
        saveReminders(next);
        return next;
      });

      const msg = getMessages(langRef.current).reminders;
      const perm = getNotificationPermission();
      if (perm === "default") {
        void requestNotificationPermission().then((result) => {
          showTransientNotice(
            msg.setBanner(args.routeShort, leadMin, formatMinutes(reminder.notifyAtMin)),
            result === "denied" ? msg.noteBlocked : msg.noteInApp,
            args.stopIdx
          );
        });
      } else {
        showTransientNotice(
          msg.setBanner(args.routeShort, leadMin, formatMinutes(reminder.notifyAtMin)),
          perm === "denied" ? msg.noteBlocked : msg.noteInApp,
          args.stopIdx
        );
      }
    },
    [reminders, showTransientNotice]
  );

  // Keyboard shortcut: "/" focuses the active search input
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (aboutOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        const input = document.querySelector<HTMLInputElement>(
          "main input[type='search'], main input[type='text']"
        );
        input?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [aboutOpen]);

  const toggleFavorite = useCallback((stopIdx: number) => {
    setFavorites((prev) => {
      const next = prev.includes(stopIdx)
        ? prev.filter((id) => id !== stopIdx)
        : [stopIdx, ...prev];
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Hydrate initial view from shareable URL query params once dataset loads
  useEffect(() => {
    if (!dataset || urlHydratedRef.current) return;
    urlHydratedRef.current = true;
    const parsed = parseShareParams(window.location.search);

    if (parsed.lang) {
      handleToggleLang(parsed.lang);
    }

    if (parsed.route) {
      const needle = parsed.route.toLowerCase();
      const route = dataset.routes.find((r) => r.short.toLowerCase() === needle);
      if (route) {
        setSelectedRouteIdx(route.idx);
        setSelectedDirection(parsed.dir ?? 0);
        setTab("routes");
        return;
      }
    }

    if (parsed.stop) {
      const stop = resolveStopParam(dataset, parsed.stop);
      if (stop) {
        setSelectedStopIdx(stop.idx);
        setTab("stops");
        return;
      }
    }

    if (parsed.from || parsed.to) {
      if (parsed.from) {
        const f = resolveStopParam(dataset, parsed.from);
        if (f) setFromStop(f);
      }
      if (parsed.to) {
        const dest = resolveStopParam(dataset, parsed.to);
        if (dest) setToStop(dest);
      }
      if (parsed.mode) setTimeMode(parsed.mode);
      if (parsed.time) setCustomTime(parsed.time);
      setTab("plan");
    }
  }, [dataset, handleToggleLang]);

  // Keep browser URL synced with the active shareable trip/stop/route state
  useEffect(() => {
    if (!dataset || !urlHydratedRef.current) return;
    const selectedStop = selectedStopIdx !== null ? dataset.stops[selectedStopIdx] ?? null : null;
    const selectedRoute =
      selectedRouteIdx !== null ? dataset.routes[selectedRouteIdx] ?? null : null;
    const nextSearch = buildSearchString({
      tab,
      fromStop,
      toStop,
      timeMode,
      customTime,
      selectedStop,
      selectedRoute,
      selectedDirection,
    });
    const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    dataset,
    tab,
    fromStop,
    toStop,
    timeMode,
    customTime,
    selectedStopIdx,
    selectedRouteIdx,
    selectedDirection,
  ]);

  const recordPair = useCallback((from: string, to: string) => {
    setRecentPairs((prev) => {
      const filtered = prev.filter((p) => !(p.from === from && p.to === to));
      const next = [{ from, to }, ...filtered].slice(0, 3);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleSaveTrip = useCallback((trip: Omit<SavedTrip, "id">) => {
    setSavedTrips((prev) => {
      const filtered = prev.filter((t) => !(t.from === trip.from && t.to === trip.to));
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const next = [{ ...trip, id }, ...filtered].slice(0, 8);
      try {
        localStorage.setItem(SAVED_TRIPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleRemoveSavedTrip = useCallback((id: string) => {
    setSavedTrips((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem(SAVED_TRIPS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const openStop = useCallback((stopIdx: number) => {
    setSelectedStopIdx(stopIdx);
    setExplicitMapSelection(null);
    setShowBrtsCorridor(false);
    setShowStopRoutesIdx(null);
    setTab("stops");
  }, []);

  const openRoute = useCallback((routeIdx: number, direction = 0) => {
    setSelectedRouteIdx(routeIdx);
    setSelectedDirection(direction);
    setExplicitMapSelection(null);
    setShowBrtsCorridor(false);
    setShowStopRoutesIdx(null);
    setTab("routes");
  }, []);

  const openItineraryOnMap = useCallback((itinerary: Itinerary) => {
    setSelectedItinerary(itinerary);
    setExplicitMapSelection({ kind: "itinerary", itinerary });
    setShowBrtsCorridor(false);
    setShowStopRoutesIdx(null);
    setTab("map");
  }, []);

  const openStopOnMap = useCallback((stopIdx: number) => {
    setExplicitMapSelection({ kind: "stop", stopIdx });
    setShowBrtsCorridor(false);
    setShowStopRoutesIdx(null);
    setTab("map");
  }, []);

  const openStopRoutesOnMap = useCallback((stopIdx: number) => {
    const isMobile =
      typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches;
    setShowBrtsCorridor(false);
    if (isMobile) {
      setShowStopRoutesIdx(stopIdx);
      setExplicitMapSelection({ kind: "stop-routes", stopIdx });
      setTab("map");
      return;
    }
    setShowStopRoutesIdx((prev) => (prev === stopIdx ? null : stopIdx));
  }, []);

  const openRouteOnMap = useCallback((route: RouteInfo, direction: number) => {
    setExplicitMapSelection({ kind: "route", route, direction });
    setShowBrtsCorridor(false);
    setShowStopRoutesIdx(null);
    setTab("map");
  }, []);

  const handleToggleBrtsCorridor = useCallback(() => {
    setShowStopRoutesIdx(null);
    setShowBrtsCorridor((prev) => !prev);
  }, []);

  // Derive the active map selection automatically from the active tab + selection
  const mapSelection: MapSelection = useMemo(() => {
    if (showBrtsCorridor && dataset) return { kind: "brts-corridor" };
    if (showStopRoutesIdx !== null && dataset) {
      return { kind: "stop-routes", stopIdx: showStopRoutesIdx };
    }
    if (tab === "map" && explicitMapSelection) return explicitMapSelection;
    if (!dataset) return { kind: "none" };
    if (tab === "plan") {
      if (selectedItinerary) return { kind: "itinerary", itinerary: selectedItinerary };
      if (fromStop) return { kind: "stop", stopIdx: fromStop.idx };
      return { kind: "none" };
    }
    if (tab === "stops") {
      if (selectedStopIdx !== null) return { kind: "stop", stopIdx: selectedStopIdx };
      return { kind: "none" };
    }
    if (tab === "routes") {
      if (selectedRouteIdx !== null && dataset.routes[selectedRouteIdx]) {
        return {
          kind: "route",
          route: dataset.routes[selectedRouteIdx],
          direction: selectedDirection,
        };
      }
      return { kind: "none" };
    }
    return explicitMapSelection ?? { kind: "none" };
  }, [
    dataset,
    showBrtsCorridor,
    showStopRoutesIdx,
    tab,
    explicitMapSelection,
    selectedItinerary,
    fromStop,
    selectedStopIdx,
    selectedRouteIdx,
    selectedDirection,
  ]);

  const brtsStopCount = useMemo(() => {
    if (!dataset) return 0;
    const unique = new Set<number>();
    for (const r of dataset.routes) {
      if (r.type !== "BRTS") continue;
      for (const pIdx of r.patterns) {
        for (const sIdx of dataset.patterns[pIdx].s) unique.add(sIdx);
      }
    }
    return unique.size;
  }, [dataset]);

  const mapCaption = useMemo(() => {
    if (!dataset) return t.app.mapCaptionFallback;
    if (mapSelection.kind === "brts-corridor") {
      return t.map.brtsCorridorCaption(brtsStopCount);
    }
    if (mapSelection.kind === "stop-routes") {
      const stopName = dataset.stops[mapSelection.stopIdx]?.name;
      const count = getRoutesThroughStop(dataset, mapSelection.stopIdx).length;
      return stopName ? t.map.stopRoutesCaption(localizeStopName(stopName, lang), count) : "";
    }
    if (mapSelection.kind === "itinerary") {
      return mapSelection.itinerary.legs.map((l) => l.route.short).join(" → ");
    }
    if (mapSelection.kind === "route") {
      return `${mapSelection.route.short} · ${lang === "gu" ? mapSelection.route.longGu : mapSelection.route.long}`;
    }
    if (mapSelection.kind === "stop") {
      const stopName = dataset.stops[mapSelection.stopIdx]?.name;
      return stopName ? localizeStopName(stopName, lang) : "";
    }
    return t.app.mapCaptionCounts(
      dataset.meta.stopCount.toLocaleString(),
      dataset.meta.routeCount.toLocaleString()
    );
  }, [dataset, mapSelection, brtsStopCount, t, lang]);

  const primaryTabs: Array<{ key: Exclude<TabKey, "map">; label: string; icon: React.ReactNode }> =
    useMemo(
      () => [
        { key: "plan", label: t.nav.plan, icon: <ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
        { key: "stops", label: t.nav.stops, icon: <MapPin className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
        { key: "routes", label: t.nav.routes, icon: <List className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
      ],
      [t.nav.plan, t.nav.stops, t.nav.routes]
    );

  const mobileNavItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = useMemo(
    () => [
      ...primaryTabs,
      { key: "map", label: t.nav.map, icon: <MapIcon className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    ],
    [primaryTabs, t.nav.map]
  );

  return (
    <div
      data-print-shell
      className="flex min-h-dvh flex-col bg-canvas lg:h-dvh lg:overflow-hidden"
    >
      {/* Slim architectural header */}
      <header className="sticky top-0 z-40 shrink-0 border-b border-line bg-surface/95 backdrop-blur-sm pt-safe print:hidden">
        <div className="flex h-12 items-center justify-between gap-2 sm:gap-4 px-safe">
          <div className="flex items-center gap-4 lg:gap-6 min-w-0">
            <button
              type="button"
              onClick={() => {
                setTab("plan");
                setExplicitMapSelection(null);
              }}
              className="flex min-h-[36px] items-center gap-2 text-left shrink-0 active:opacity-80"
            >
              <BrandMark />
              <span className="text-[14px] font-semibold tracking-[-0.025em] text-ink">
                {PROJECT.name}
              </span>
            </button>

            {/* Desktop inline tabs (Plan / Stops / Routes — map is always visible on right) */}
            <nav
              aria-label={t.nav.primaryAria}
              className="hidden lg:flex h-12 items-center gap-5"
            >
              {primaryTabs.map((item) => {
                const active = tab === item.key || (tab === "map" && item.key === "plan");
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      setExplicitMapSelection(null);
                    }}
                    className={`relative flex h-full items-center text-[13px] transition ${
                      active
                        ? "font-medium text-ink"
                        : "font-normal text-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-1px] left-0 right-0 h-[1.5px] bg-ink"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Tablet nav includes Map since split view starts at lg */}
            <nav
              aria-label={t.nav.tabletAria}
              className="hidden md:flex lg:hidden h-12 items-center gap-1"
            >
              {mobileNavItems.map((item) => {
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      if (item.key !== "map") setExplicitMapSelection(null);
                    }}
                    className={`relative flex h-full min-w-[52px] items-center justify-center px-2.5 text-[13.5px] transition active:bg-surface-subtle/60 ${
                      active
                        ? "font-medium text-ink"
                        : "font-normal text-muted hover:text-ink"
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute bottom-[-1px] left-1.5 right-1.5 h-[1.5px] bg-ink"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right utility cluster: offline indicator, clock, language toggle, theme toggle, GitHub, About */}
          <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
            {isOffline && (
              <span className="inline-flex items-center gap-1 rounded-[5px] bg-amber-soft px-1.5 py-0.5 text-[11px] font-medium text-amber-ink">
                <WifiOff className="h-3 w-3" />
                <span className="hidden min-[420px]:inline">{t.app.offline}</span>
              </span>
            )}
            <span className="hidden min-[380px]:inline text-[12.5px] font-medium tabular-nums text-ink-secondary pr-1">
              {formatMinutes(nowMin)}
            </span>
            <span aria-hidden="true" className="hidden min-[380px]:block h-3.5 w-px bg-line mx-0.5" />
            <LanguageToggle lang={lang} onToggle={handleToggleLang} />
            <ThemeToggle theme={theme} lang={lang} onToggle={handleToggleTheme} />
            <div className="group/gh relative">
              <a
                href={PROJECT.repoUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={t.app.githubAria}
                className="flex h-9 w-9 lg:h-7 lg:w-7 items-center justify-center rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
              >
                <Github className="h-[16px] w-[16px] lg:h-[15px] lg:w-[15px]" />
              </a>
              <div
                role="tooltip"
                className="pointer-events-none invisible absolute right-0 top-full z-50 mt-2 w-52 translate-y-1 rounded-lg border border-line bg-surface px-3 py-2 opacity-0 shadow-[0_10px_28px_-8px_rgba(0,0,0,0.22)] transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/gh:visible group-hover/gh:translate-y-0 group-hover/gh:opacity-100 group-focus-within/gh:visible group-focus-within/gh:translate-y-0 group-focus-within/gh:opacity-100"
              >
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-500 shrink-0" />
                  <span>{t.app.githubStarTitle}</span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-muted">
                  {t.app.githubStarBodyBefore}
                  <span className="whitespace-nowrap font-mono text-ink-secondary">
                    rajkot-bus
                  </span>
                  {t.app.githubStarBodyAfter}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              aria-label={t.app.aboutAria}
              title={t.app.aboutTitle}
              className="inline-flex h-9 min-w-9 lg:h-7 lg:min-w-0 items-center justify-center gap-1 rounded-md px-2 text-[12px] font-medium text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
            >
              <Info className="h-[16px] w-[16px] lg:h-[14px] lg:w-[14px]" />
              <span className="hidden sm:inline">{t.app.about}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main workspace: architectural split screen on desktop, focused single view on mobile */}
      <div className="flex flex-1 min-h-0">
        {/* Left rail (Plan / Stops / Routes) */}
        <main
          ref={railRef}
          data-print-rail
          className="flex flex-col w-full bg-surface lg:w-[400px] xl:w-[432px] lg:shrink-0 lg:border-r lg:border-line lg:overflow-y-auto pb-[calc(3.75rem+env(safe-area-inset-bottom,0px))] md:pb-0 print:pb-0"
        >
          <div ref={railContentRef} className="flex min-h-full flex-col">
          {isOffline && (
            <div
              role="status"
              className={`flex items-center gap-2 border-b border-amber-ink/15 bg-amber-soft px-4 py-1.5 text-[11.5px] font-medium text-amber-ink sm:px-5 ${
                tab === "map" ? "hidden lg:flex" : "flex"
              }`}
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>{t.app.offlineHint}</span>
            </div>
          )}
          {errorDetail ? (
            <div className="p-6 text-center">
              <p className="text-[13px] text-red-700 dark:text-red-400">
                {t.app.loadError(errorDetail)}
              </p>
              <button
                type="button"
                onClick={loadDataset}
                className="mt-3 inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[12px] font-medium text-ink transition hover:border-line-strong hover:bg-surface-subtle"
              >
                {t.app.retry}
              </button>
            </div>
          ) : !dataset ? (
            <SidebarSkeleton />
          ) : (
            <div className="flex-1">
              {(tab === "plan" || tab === "map") && (
                <div className={tab === "map" ? "hidden lg:block" : "block"}>
                  <PlanView
                    dataset={dataset}
                    nowMin={nowMin}
                    lang={lang}
                    fromStop={fromStop}
                    toStop={toStop}
                    timeMode={timeMode}
                    customTime={customTime}
                    onTimeModeChange={setTimeMode}
                    onCustomTimeChange={setCustomTime}
                    selectedItineraryId={selectedItinerary?.id ?? null}
                    onFromChange={(s) => {
                      setFromStop(s);
                      setShowBrtsCorridor(false);
                    }}
                    onToChange={(s) => {
                      setToStop(s);
                      setShowBrtsCorridor(false);
                    }}
                    onSelectItinerary={(it) => {
                      setSelectedItinerary(it);
                      if (it) setShowBrtsCorridor(false);
                    }}
                    onOpenItineraryOnMap={openItineraryOnMap}
                    onOpenStop={openStop}
                    recentPairs={recentPairs}
                    onRecordPair={recordPair}
                    savedTrips={savedTrips}
                    onSaveTrip={handleSaveTrip}
                    onRemoveSavedTrip={handleRemoveSavedTrip}
                    userPos={userPos}
                    reminders={reminders}
                    onToggleReminder={handleToggleReminder}
                  />
                </div>
              )}

              {tab === "stops" && (
                <StopsView
                  dataset={dataset}
                  nowMin={nowMin}
                  lang={lang}
                  selectedStopIdx={selectedStopIdx}
                  onSelectStop={(idx) => {
                    setSelectedStopIdx(idx);
                    if (idx !== null) setShowBrtsCorridor(false);
                    setShowStopRoutesIdx(null);
                  }}
                  favorites={favorites}
                  onToggleFavorite={toggleFavorite}
                  onOpenStopOnMap={openStopOnMap}
                  onOpenStopRoutesOnMap={openStopRoutesOnMap}
                  showingStopRoutes={
                    selectedStopIdx !== null && showStopRoutesIdx === selectedStopIdx
                  }
                  onPlanFrom={(s) => {
                    setFromStop(s);
                    setSelectedItinerary(null);
                    setShowStopRoutesIdx(null);
                    setTab("plan");
                  }}
                  onPlanTo={(s) => {
                    setToStop(s);
                    setSelectedItinerary(null);
                    setShowStopRoutesIdx(null);
                    setTab("plan");
                  }}
                  onOpenRoute={openRoute}
                  userPos={userPos}
                  geoStatus={geoStatus}
                  locating={locating}
                  onRequestLocation={() => requestLocation()}
                  reminders={reminders}
                  onToggleReminder={handleToggleReminder}
                />
              )}

              {tab === "routes" && (
                <RoutesView
                  dataset={dataset}
                  nowMin={nowMin}
                  lang={lang}
                  selectedRouteIdx={selectedRouteIdx}
                  selectedDirection={selectedDirection}
                  onSelectRoute={(idx, dir) => {
                    setSelectedRouteIdx(idx);
                    setSelectedDirection(dir);
                    if (idx !== null) {
                      setShowBrtsCorridor(false);
                      setShowStopRoutesIdx(null);
                    }
                  }}
                  onOpenRouteOnMap={openRouteOnMap}
                  onOpenStop={openStop}
                />
              )}

              {/* Full-bleed map tab on mobile & tablet — kept mounted once visited so WebGL isn't torn down */}
              {mobileMapVisited && (
                <div
                  className={`relative h-[calc(100dvh-3rem-env(safe-area-inset-top,0px)-3.75rem-env(safe-area-inset-bottom,0px))] md:h-[calc(100dvh-3rem-env(safe-area-inset-top,0px))] w-full lg:hidden print:hidden ${
                    tab === "map" ? "block" : "hidden"
                  }`}
                >
                  <TransitMap
                    dataset={dataset}
                    selection={mapSelection}
                    theme={theme}
                    lang={lang}
                    visible={tab === "map"}
                    themeApplyRef={mapThemeApplyRef}
                    onSelectStop={(s) => openStop(s.idx)}
                    userPos={userPos}
                    geoStatus={geoStatus}
                    locating={locating}
                    locateTick={locateTick}
                    onRequestLocation={() => requestLocation({ flyTo: true })}
                    onToggleBrtsCorridor={handleToggleBrtsCorridor}
                  />
                  {mapCaption && (
                    <div className="pointer-events-none absolute left-[max(0.75rem,env(safe-area-inset-left,0px))] top-3 z-10 flex max-w-[calc(100%-13.5rem)] sm:max-w-[55%] items-center gap-1.5 rounded-md border border-line bg-surface/92 px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] backdrop-blur-md">
                      <span className="truncate">{mapCaption}</span>
                      {mapSelection.kind !== "none" && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowBrtsCorridor(false);
                            setShowStopRoutesIdx(null);
                            setExplicitMapSelection({ kind: "none" });
                          }}
                          aria-label={t.app.resetMapAria}
                          className="pointer-events-auto -my-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Subtle dismissible Add to Home Screen prompt */}
          {dataset && (
            <div className={`print:hidden ${tab === "map" ? "hidden lg:block" : "block"}`}>
              <InstallPrompt lang={lang} />
            </div>
          )}

          {/* Quiet attribution & project links footer */}
          {dataset && (
            <footer
              className={`mt-auto border-t border-line bg-canvas px-4 py-2.5 text-[11.5px] text-muted sm:px-5 print:hidden ${
                tab === "map" ? "hidden lg:block" : "block"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span>{t.app.footerScheduled}</span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAboutOpen(true)}
                    className="font-medium text-ink-secondary transition hover:text-ink hover:underline"
                  >
                    {t.app.about}
                  </button>
                  <span aria-hidden="true" className="text-line-strong">
                    ·
                  </span>
                  <a
                    href={PROJECT.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-ink-secondary transition hover:text-ink hover:underline"
                  >
                    GitHub
                  </a>
                  <span aria-hidden="true" className="text-line-strong">
                    ·
                  </span>
                  <a
                    href={PROJECT.dataSourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="transition hover:text-ink hover:underline"
                  >
                    rrl-gtfs
                  </a>
                </div>
              </div>
            </footer>
          )}
          </div>
        </main>

        {/* Right persistent vector map on desktop — mounts immediately in parallel with transit-data.json */}
        <section className="relative hidden lg:block lg:flex-1 min-w-0 print:hidden">
          <TransitMap
            dataset={dataset}
            selection={mapSelection}
            theme={theme}
            lang={lang}
            themeApplyRef={mapThemeApplyRef}
            onSelectStop={(s) => openStop(s.idx)}
            userPos={userPos}
            geoStatus={geoStatus}
            locating={locating}
            locateTick={locateTick}
            onRequestLocation={() => requestLocation({ flyTo: true })}
            onToggleBrtsCorridor={handleToggleBrtsCorridor}
          />
          <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[60%] items-center gap-2 rounded-md border border-line bg-surface/92 px-2.5 py-1.5 text-[11.5px] font-medium text-ink shadow-[0_1px_3px_rgb(0_0_0/0.08)] backdrop-blur-md">
            <span className="truncate">{mapCaption}</span>
            {mapSelection.kind !== "none" && (
              <button
                type="button"
                onClick={() => {
                  setShowBrtsCorridor(false);
                  setShowStopRoutesIdx(null);
                  setExplicitMapSelection({ kind: "none" });
                  if (tab === "plan") setSelectedItinerary(null);
                  if (tab === "stops") setSelectedStopIdx(null);
                  if (tab === "routes") setSelectedRouteIdx(null);
                }}
                aria-label={t.app.resetMapAria}
                className="pointer-events-auto shrink-0 text-muted transition hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Transient in-app reminder toast */}
      {reminderNotice && (
        <div
          role="status"
          aria-live="polite"
          className="animate-sheet-in fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-50 mx-auto flex max-w-md items-start justify-between gap-2 rounded-lg border border-amber-ink/25 bg-surface px-3.5 py-2.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.28)] md:bottom-4 print:hidden"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-ink" strokeWidth={1.9} />
            <div className="min-w-0">
              <div className="text-[12.5px] font-semibold text-ink">{reminderNotice.title}</div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
                {reminderNotice.body}
              </p>
              {reminderNotice.stopIdx !== undefined && (
                <button
                  type="button"
                  onClick={() => {
                    openStop(reminderNotice.stopIdx!);
                    setReminderNotice(null);
                  }}
                  className="mt-1 inline-flex min-h-[32px] lg:min-h-0 items-center text-[12px] lg:text-[11.5px] font-semibold text-brts-text hover:underline"
                >
                  {t.reminders.viewStop} →
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReminderNotice(null)}
            aria-label={t.reminders.dismissAria}
            className="-mr-1 -mt-1 flex h-9 w-9 lg:m-0 lg:h-6 lg:w-6 shrink-0 items-center justify-center rounded-md text-faint transition hover:bg-surface-subtle hover:text-ink active:bg-surface-hover"
          >
            <X className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile bottom tab bar */}
      <nav
        aria-label={t.nav.mobileAria}
        className="fixed bottom-0 left-0 right-0 z-40 grid min-h-[3.75rem] grid-cols-4 border-t border-line bg-surface/95 backdrop-blur-md pb-safe md:hidden print:hidden"
      >
        {mobileNavItems.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                if (item.key !== "map") setExplicitMapSelection(null);
              }}
              className={`relative flex min-h-[3.5rem] flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] transition active:bg-surface-subtle/70 ${
                active ? "font-semibold text-ink" : "font-normal text-faint"
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-[-1px] h-[2px] w-9 bg-ink"
                />
              )}
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* About & project links dialog (lazy-loaded on first open) */}
      {aboutOpen && (
        <AboutDialog
          open={aboutOpen}
          onClose={() => setAboutOpen(false)}
          meta={dataset?.meta ?? null}
          lang={lang}
        />
      )}
    </div>
  );
}
