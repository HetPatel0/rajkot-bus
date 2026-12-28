"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getMessages, type Lang } from "@/lib/i18n";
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
import { localizeStopName } from "@/lib/stops-gu";
import { formatMinutes, getIstNowMinutes } from "@/lib/transit";

export interface ReminderNotice {
  title: string;
  body: string;
  stopIdx?: number;
}

export interface ToggleReminderArgs {
  routeShort: string;
  routeType: "BRTS" | "RMTS";
  stopIdx: number;
  stopName: string;
  headsign: string;
  depMin: number;
  waitMin: number;
}

export function useReminders(lang: Lang) {
  const [reminders, setReminders] = useState<BusReminder[]>([]);
  const [reminderNotice, setReminderNotice] = useState<ReminderNotice | null>(
    null
  );
  const langRef = useRef<Lang>(lang);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    setReminders(loadActiveReminders(getIstNowMinutes()));
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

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
        const body = msg.firedBody(
          stopLabel,
          rem.leadMin,
          formatMinutes(rem.depMin)
        );
        const targetUrl = `/?stop=${encodeURIComponent(rem.stopName)}`;

        void showReminderNotification(title, body, rem.id, targetUrl);
        setReminderNotice({ title, body, stopIdx: rem.stopIdx });
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(
          () => setReminderNotice(null),
          15_000
        );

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

  const showTransientNotice = useCallback(
    (title: string, body: string, stopIdx?: number) => {
      setReminderNotice({ title, body, stopIdx });
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => setReminderNotice(null), 5500);
    },
    []
  );

  const toggleReminder = useCallback(
    (args: ToggleReminderArgs) => {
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
        const next = [reminder, ...prev.filter((r) => r.id !== reminder.id)].slice(
          0,
          12
        );
        saveReminders(next);
        return next;
      });

      const msg = getMessages(langRef.current).reminders;
      const perm = getNotificationPermission();
      if (perm === "default") {
        void requestNotificationPermission().then((result) => {
          showTransientNotice(
            msg.setBanner(
              args.routeShort,
              leadMin,
              formatMinutes(reminder.notifyAtMin)
            ),
            result === "denied" ? msg.noteBlocked : msg.noteInApp,
            args.stopIdx
          );
        });
      } else {
        showTransientNotice(
          msg.setBanner(
            args.routeShort,
            leadMin,
            formatMinutes(reminder.notifyAtMin)
          ),
          perm === "denied" ? msg.noteBlocked : msg.noteInApp,
          args.stopIdx
        );
      }
    },
    [reminders, showTransientNotice]
  );

  const dismissNotice = useCallback(() => {
    setReminderNotice(null);
  }, []);

  return { reminders, reminderNotice, toggleReminder, dismissNotice };
}
