import { useEffect, useState } from "react";
import { useTranslation } from "@carenest/i18n";
import type { Patient } from "@carenest/shared";

/** "Father · 72 · Male", "Myself · 34 · Female" and long dates, in the app language. */
export function usePatientLabels() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language.startsWith("hi") ? "hi-IN" : "en-IN";
  const long = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const relation = (value: Patient["relation"]) => t(`family.relations.${value}`);
  return {
    relation,
    sex: (value: Patient["sex"]) => t(`family.sex.${value}`),
    summary: (patient: Pick<Patient, "relation" | "age" | "sex">) =>
      [relation(patient.relation), patient.age, t(`family.sex.${patient.sex}`)].join(" · "),
    /** For plain ISO dates (no time), so the day never shifts with the time zone. */
    date: (isoDate: string) => long.format(new Date(`${isoDate.slice(0, 10)}T00:00:00Z`)),
  };
}

/** The current time, refreshed every `everyMs`, for countdowns shown on screen. */
export function useNow(everyMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

/** Dates and arrival windows for visits, in India time. */
export function useVisitDates() {
  const { i18n } = useTranslation();
  const locale = i18n.language.startsWith("hi") ? "hi-IN" : "en-IN";
  const zone = "Asia/Kolkata";
  const short = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: zone });
  const full = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: zone,
  });
  const time = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: zone });
  return {
    short: (iso: string) => short.format(new Date(iso)),
    full: (iso: string) => full.format(new Date(iso)),
    time: (iso: string) => time.format(new Date(iso)),
  };
}
