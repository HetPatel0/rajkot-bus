const REMINDERS_STORAGE_KEY = "rajkot-bus:reminders:v1";

export const DEFAULT_REMINDER_LEAD_MIN = 10;

export interface BusReminder {
  id: string;
  routeShort: string;
  routeType: "BRTS" | "RMTS";
  stopIdx: number;
  stopName: string;
  headsign: string;
  depMin: number;
  leadMin: number;
  notifyAtMin: number;
  createdDateKey: string;
}

const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const IST_CLOCK_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

export function getIstDateKey(date = new Date()): string {
  return IST_DATE_FORMATTER.format(date);
}

/** Return exact milliseconds elapsed since midnight in Asia/Kolkata (IST). */
export function getIstElapsedMs(date = new Date()): number {
  const parts = IST_CLOCK_FORMATTER.formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const second = Number(parts.find((p) => p.type === "second")?.value ?? 0);
  return ((hour * 60 + minute) * 60 + second) * 1000 + date.getMilliseconds();
}

/** Pick a practical lead time in minutes for an upcoming bus departure, or null if too soon. */
export function computeReminderLeadMin(
  waitMin: number,
  preferredLeadMin = DEFAULT_REMINDER_LEAD_MIN
): number | null {
  if (waitMin > preferredLeadMin) return preferredLeadMin;
  if (waitMin > 5) return 5;
  if (waitMin > 2) return 2;
  if (waitMin >= 2) return 1;
  return null;
}

export function buildReminderId(routeShort: string, stopIdx: number, depMin: number): string {
  return `${routeShort}:${stopIdx}:${depMin}`;
}

export function createBusReminder(args: {
  routeShort: string;
  routeType: "BRTS" | "RMTS";
  stopIdx: number;
  stopName: string;
  headsign: string;
  depMin: number;
  leadMin: number;
  dateKey?: string;
}): BusReminder {
  const createdDateKey = args.dateKey ?? getIstDateKey();
  return {
    id: buildReminderId(args.routeShort, args.stopIdx, args.depMin),
    routeShort: args.routeShort,
    routeType: args.routeType,
    stopIdx: args.stopIdx,
    stopName: args.stopName,
    headsign: args.headsign,
    depMin: args.depMin,
    leadMin: args.leadMin,
    notifyAtMin: args.depMin - args.leadMin,
    createdDateKey,
  };
}

/** Return milliseconds remaining until a reminder should trigger (clamped >= 0). */
export function msUntilReminder(reminder: BusReminder, now = new Date()): number {
  const targetMs = reminder.notifyAtMin * 60_000;
  return Math.max(0, targetMs - getIstElapsedMs(now));
}

export function pruneActiveReminders(
  reminders: BusReminder[],
  nowMin: number,
  todayKey = getIstDateKey()
): BusReminder[] {
  return reminders.filter(
    (r) =>
      r &&
      typeof r.id === "string" &&
      r.createdDateKey === todayKey &&
      typeof r.depMin === "number" &&
      r.depMin > nowMin &&
      r.notifyAtMin >= nowMin - 1
  );
}

export function loadActiveReminders(nowMin: number): BusReminder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return pruneActiveReminders(parsed as BusReminder[], nowMin);
  } catch {
    return [];
  }
}

export function saveReminders(reminders: BusReminder[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
  } catch {
    // ignore storage errors
  }
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | "unsupported"
> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  if (Notification.permission === "granted" || Notification.permission === "denied") {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showReminderNotification(
  title: string,
  body: string,
  tag: string,
  url = "/"
): Promise<boolean> {
  if (typeof window === "undefined" || getNotificationPermission() !== "granted") {
    return false;
  }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          tag,
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          data: { url },
        });
        return true;
      }
    }
  } catch {
    // Fall back to standard Notification constructor
  }
  try {
    new Notification(title, { body, tag, icon: "/icon-192.png" });
    return true;
  } catch {
    return false;
  }
}
