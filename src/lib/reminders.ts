"use client";

// Daily task reminders, using the device's own notifications.
// Settings are per device (notification permission is per device anyway).
// They fire while Ventures HQ is open — in a tab, or the installed app running in the background.
import { useEffect } from "react";
import type { Data } from "./store";
import { today } from "./dates";
import { dueOn, isDone, isOverdue } from "./progress";

const SETTINGS_KEY = "vhq-reminders";
const LAST_KEY = "vhq-reminder-last";

export interface ReminderSettings { enabled: boolean; time: string }
export const DEFAULT_REMINDERS: ReminderSettings = { enabled: false, time: "08:00" };

export const notificationsSupported = () => typeof window !== "undefined" && "Notification" in window;

export function loadReminderSettings(): ReminderSettings {
  try { return { ...DEFAULT_REMINDERS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") }; } catch { return DEFAULT_REMINDERS; }
}
export function saveReminderSettings(s: ReminderSettings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("vhq-reminders-changed"));
}

export function reminderContent(data: Data, iso = today()): { title: string; body: string; url: string } | null {
  const live = data.tasks.filter((t) => !t.archived_at);
  const dueToday = dueOn(live, iso).filter((t) => !isDone(t));
  const overdue = live.filter((t) => isOverdue(t, iso));
  const milestones = data.milestones.filter((m) => m.due_date === iso && !m.completed_at);
  if (!dueToday.length && !overdue.length && !milestones.length) return null;
  const parts = [
    dueToday.length && `${dueToday.length} task${dueToday.length === 1 ? "" : "s"} due today`,
    overdue.length && `${overdue.length} overdue`,
    milestones.length && `${milestones.length} milestone${milestones.length === 1 ? "" : "s"}`,
  ].filter(Boolean);
  const names = [...overdue, ...dueToday].slice(0, 3).map((t) => `• ${t.title}`);
  return { title: parts.join(" · "), body: names.join("\n") || milestones.map((m) => `• ${m.title}`).slice(0, 3).join("\n"), url: "/planning" };
}

export async function showNotification(n: { title: string; body: string; url: string }) {
  const opts: NotificationOptions = { body: n.body, icon: "/pwa-icon/192", badge: "/pwa-icon/192", tag: "vhq-daily", data: { url: n.url } };
  const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (reg) await reg.showNotification(n.title, opts);
  else {
    const notif = new Notification(n.title, opts);
    notif.onclick = () => { window.focus(); window.location.assign(n.url); notif.close(); };
  }
}

/** Keeps the daily reminder scheduled while the app is open. */
export function useDailyReminder(data: Data, active: boolean) {
  useEffect(() => {
    if (!active || !notificationsSupported()) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = () => {
      clearTimeout(timer);
      const s = loadReminderSettings();
      if (!s.enabled || Notification.permission !== "granted") return;
      const now = new Date();
      const [h, m] = s.time.split(":").map(Number);
      const at = new Date(now); at.setHours(h, m, 0, 0);
      const iso = today();
      if (now >= at) {
        if (localStorage.getItem(LAST_KEY) !== iso) {
          localStorage.setItem(LAST_KEY, iso);
          const content = reminderContent(data, iso);
          if (content) void showNotification(content);
        }
        at.setDate(at.getDate() + 1); // next one tomorrow
      }
      timer = setTimeout(check, Math.min(at.getTime() - now.getTime() + 1000, 6 * 3600 * 1000));
    };

    check();
    const onVisible = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("vhq-reminders-changed", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("vhq-reminders-changed", check);
    };
  }, [data, active]);
}
