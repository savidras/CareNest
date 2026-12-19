import * as seed from "./seed.ts";
import type { SlotDay, SlotWindow } from "@carenest/shared";

export const istToUtc = (date: string, time: string) =>
  new Date(`${date}T${time}:00+05:30`).toISOString();
export const addDays = (date: string, count: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + count * 86400000)
    .toISOString()
    .slice(0, 10);
export const istDate = (now: number) =>
  new Date(now + 19800000).toISOString().slice(0, 10);
export function windowFor(
  date: string,
  start: string,
  end: string,
  period: SlotWindow["period"],
): SlotWindow {
  const format = (time: string) =>
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(istToUtc(date, time)));
  return {
    id: `win_${date}_${start.replace(":", "")}`,
    start: istToUtc(date, start),
    end: istToUtc(date, end),
    label: `${format(start)}–${format(end)}`,
    period,
    available:
      !seed.fullDays.includes(date) &&
      !(seed.fullWindows as Record<string, string[]>)[date]?.includes(start),
  };
}
export function slotDays(from = seed.DEMO_TODAY, days = 6): SlotDay[] {
  return Array.from({ length: days }, (_, index) => {
    const date = addDays(from, index);
    const windows = seed.windowTemplate.map(([period, start, end]) =>
      windowFor(date, start, end, period as SlotWindow["period"]),
    );
    return {
      date,
      dayLabel:
        date === seed.DEMO_TODAY
          ? "Today"
          : new Intl.DateTimeFormat("en-IN", {
              weekday: "short",
              timeZone: "Asia/Kolkata",
            }).format(new Date(`${date}T00:00:00Z`)),
      full: windows.every((window) => !window.available),
      windows,
    };
  });
}
export function findWindow(id: string): SlotWindow | undefined {
  const match = /^win_(\d{4}-\d{2}-\d{2})_(\d{4})$/.exec(id);
  if (!match || Number.isNaN(Date.parse(match[1]))) return undefined;
  return slotDays(match[1], 1)[0]?.windows.find((window) => window.id === id);
}
