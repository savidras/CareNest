/** Date strip and arrival windows (33, 34, 46, 64). */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { CalendarX2, CircleCheck } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type SlotDay, type SlotWindow } from "@carenest/shared";
import { CareText } from "./care-text";
import { Btn, Loading, Note, SectionTitle } from "./kit";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";

const c = theme.colors;
const PERIODS = ["morning", "afternoon", "evening"] as const;
export type ChosenWindow = SlotWindow & { date: string };

export function SlotPicker({
  addressId,
  serviceIds,
  value,
  onChange,
  dateTitle,
  windowTitle,
}: {
  addressId: string | null;
  serviceIds: string[];
  value: ChosenWindow | null;
  onChange: (window: ChosenWindow) => void;
  dateTitle?: string;
  windowTitle?: string;
}) {
  const { t, i18n } = useTranslation();
  const slots = useApiQuery(
    endpoints.slots.list,
    { addressId: addressId ?? "", serviceIds },
    { enabled: !!addressId && serviceIds.length > 0 },
  );
  const notify = useApiMutation(endpoints.slots.notify);
  const [picked, setDate] = useState<string | null>(value?.date ?? null);
  const locale = i18n.language.startsWith("hi") ? "hi-IN" : "en-IN";
  const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  const longDay = (iso: string) => format(iso, { weekday: "short", day: "numeric", month: "short" });
  const weekday = (day: SlotDay) => (day.dayLabel === "Today" ? t("book.today") : format(day.date, { weekday: "short" }));

  // Until someone picks a day, show the first one with free times.
  const date = picked ?? slots.data?.find((entry) => !entry.full)?.date ?? slots.data?.[0]?.date ?? null;

  const day = slots.data?.find((entry) => entry.date === date);
  const nextOpen = slots.data?.find((entry) => entry.date > (date ?? "") && !entry.full);

  return (
    <>
      <SectionTitle>{dateTitle ?? t("book.date")}</SectionTitle>
      {slots.isLoading && <Loading />}
      {slots.isError && (
        <Note tone="error" title={t("common.error")}>
          <Btn kind="link" title={t("common.retry")} onPress={() => void slots.refetch()} style={styles.link} />
        </Note>
      )}
      {slots.data && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days} style={styles.daysWrap}>
          {slots.data.map((entry) => {
            const selected = entry.date === date;
            return (
              <Pressable
                key={entry.date}
                testID={`day-${entry.date}`}
                accessibilityRole="button"
                accessibilityLabel={`${longDay(entry.date)}${entry.full ? `, ${t("book.full")}` : ""}`}
                accessibilityState={{ selected }}
                onPress={() => setDate(entry.date)}
                style={[styles.day, selected && styles.daySelected]}
              >
                <CareText style={[styles.dayWeek, selected && styles.onPrimary]}>{weekday(entry)}</CareText>
                <CareText weight="bold" style={[styles.dayNumber, selected && styles.onPrimary]}>
                  {new Date(`${entry.date}T00:00:00Z`).getUTCDate()}
                </CareText>
                <CareText style={[styles.dayMonth, selected && styles.onPrimary]}>
                  {entry.full ? t("book.full") : format(entry.date, { month: "short" })}
                </CareText>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {day && <SectionTitle>{windowTitle ?? t("book.window")}</SectionTitle>}
      {day?.full ? (
        <>
          <Note tone="warning" icon={CalendarX2} title={t("book.noTimes", { day: longDay(day.date) })}>
            {t("book.noTimesBody")}
          </Note>
          {nextOpen && (
            <Btn kind="outline" title={t("book.seeDay", { day: longDay(nextOpen.date) })} onPress={() => setDate(nextOpen.date)} />
          )}
          {notify.isSuccess ? (
            <Note tone="success" icon={CircleCheck}>
              {t("book.willCall")}
            </Note>
          ) : (
            <Btn
              kind="link"
              title={t("book.askCall")}
              loading={notify.isPending}
              onPress={() => addressId && notify.mutate({ input: { date: day.date, addressId, serviceIds } })}
              style={styles.link}
            />
          )}
        </>
      ) : (
        day &&
        PERIODS.map((period) => {
          const windows = day.windows.filter((window) => window.period === period);
          if (!windows.length) return null;
          return (
            <View key={period} style={styles.period}>
              <CareText style={styles.periodLabel}>{t(`book.periods.${period}`)}</CareText>
              <View style={styles.windows}>
                {windows.map((window) => {
                  const selected = value?.id === window.id;
                  return (
                    <Pressable
                      key={window.id}
                      testID={`window-${window.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${longDay(day.date)}, ${window.label}`}
                      accessibilityState={{ selected, disabled: !window.available }}
                      disabled={!window.available}
                      onPress={() => onChange({ ...window, date: day.date })}
                      style={[styles.window, selected && styles.windowSelected, !window.available && styles.windowOff]}
                    >
                      <CareText
                        weight="semibold"
                        style={[styles.windowText, selected && styles.onPrimary, !window.available && { color: c.onDisabled }]}
                      >
                        {window.available ? window.label : t("book.windowFull", { label: window.label })}
                      </CareText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })
      )}
      {day && <CareText style={styles.small}>{t("book.windowHint")}</CareText>}
    </>
  );
}

const styles = StyleSheet.create({
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  daysWrap: { marginHorizontal: -20 },
  days: { gap: 8, paddingHorizontal: 20 },
  day: {
    width: 64,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  daySelected: { backgroundColor: c.primary, borderColor: c.primary },
  dayWeek: { fontSize: 13.5, color: c.muted },
  dayNumber: { fontSize: 21, lineHeight: 28, color: c.text },
  dayMonth: { fontSize: 12.5, color: c.muted },
  onPrimary: { color: "#FFFFFF" },
  period: { gap: 8 },
  periodLabel: { fontSize: 14.5, color: c.muted },
  windows: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  window: {
    flexBasis: "47%",
    flexGrow: 1,
    maxWidth: "50%",
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: c.control,
    backgroundColor: c.surface,
    paddingHorizontal: 8,
  },
  windowSelected: { backgroundColor: c.primary, borderColor: c.primary },
  windowOff: { backgroundColor: c.disabled, borderColor: c.disabled },
  windowText: { fontSize: 15.5, color: c.text, textAlign: "center" },
});
