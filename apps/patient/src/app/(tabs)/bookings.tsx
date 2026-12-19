/** Bookings (55) and its empty state (56). */
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { CalendarDays, ChevronRight } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import type { BookingCard } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Badge, Btn, HeaderBar, Loading, Note, Screen, Segmented } from "@/components/kit";
import { Empty, SignedOut } from "@/components/signed-out";
import { useVisitDates } from "@/components/people";
import { useBookings } from "@/lib/api-hooks";
import { useSession } from "@/lib/api-runtime";

const c = theme.colors;
type Tab = "upcoming" | "past" | "cancelled";
const TONE: Partial<Record<BookingCard["status"], "success" | "warning" | "note" | "neutral" | "error">> = {
  awaiting_approval: "warning",
  running_late: "warning",
  pending_payment: "warning",
  payment_failed: "error",
  approval_declined: "error",
  unassigned: "note",
  cancelled: "neutral",
  expired: "neutral",
};

export default function Bookings() {
  const { t } = useTranslation();
  const router = useRouter();
  const signedIn = useSession((state) => !!state.session);
  const [tab, setTab] = useState<Tab>("upcoming");
  const list = useBookings(tab);
  const dates = useVisitDates();

  return (
    <Screen header={<HeaderBar back={false} title={t("tabs.bookings")} />}>
      {!signedIn ? (
        <SignedOut icon={CalendarDays} title={t("bookings.signedOutTitle")} body={t("bookings.signedOutBody")} />
      ) : (
        <>
          <Segmented
            value={tab}
            onChange={setTab}
            options={(["upcoming", "past", "cancelled"] as const).map((value) => ({ value, label: t(`bookings.tabs.${value}`) }))}
          />
          {list.isLoading && <Loading />}
          {list.isError && (
            <Note tone="error" title={t("common.error")}>
              <Btn kind="link" title={t("common.retry")} onPress={() => void list.refetch()} style={styles.link} />
            </Note>
          )}
          {list.data?.items.length === 0 && (
            <Empty
              icon={CalendarDays}
              title={t(`bookings.empty.${tab}`)}
              body={t("bookings.emptyBody")}
              action={tab === "upcoming" ? t("bookings.book") : undefined}
              onAction={() => router.push("/services")}
            />
          )}
          {list.data?.items.map((item) => (
            <Pressable
              key={item.id}
              testID={`booking-${item.id}`}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/booking/[id]", params: { id: item.id } })}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.head}>
                <CareText weight="semibold" style={styles.title}>
                  {item.serviceName}
                </CareText>
                <ChevronRight size={22} color={c.text} />
              </View>
              <CareText style={styles.meta}>
                {item.patientName} · {dates.short(item.window.start)} · {item.window.label}
              </CareText>
              <View style={styles.badge}>
                <Badge tone={TONE[item.status] ?? "success"} label={item.headline} />
              </View>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  card: { gap: 6, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  pressed: { opacity: 0.85 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  title: { flexShrink: 1, fontSize: 17, lineHeight: 23, color: c.text },
  meta: { fontSize: 15, lineHeight: 21, color: c.muted },
  badge: { flexDirection: "row" },
});
