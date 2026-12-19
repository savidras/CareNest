/**
 * One visit, every state: awaiting approval (39), unassigned (40), assigned (41), on the way (43),
 * running late (44), in progress (45), cancelled (48), completed (49), plus the cancel sheet (47).
 */
import { useState, type ReactNode } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CalendarCheck,
  CalendarClock,
  CalendarX2,
  Check,
  CircleCheck,
  CircleX,
  Clock,
  CreditCard,
  Flag,
  Headset,
  Hourglass,
  IndianRupee,
  Navigation,
  Phone,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints, type Booking, type BookingStatus } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import {
  Avatar,
  Badge,
  Btn,
  EmergencyBar,
  Group,
  HeaderBar,
  KeyValues,
  Loading,
  Note,
  Row,
  Screen,
  Sheet,
  type IconType,
} from "@/components/kit";
import { useMoney } from "@/components/catalogue";
import { usePatientLabels, useVisitDates } from "@/components/people";
import { useApiMutation, useApiQuery, useBooking } from "@/lib/api-hooks";
import { demoMode, isReal, mock } from "@/lib/api-runtime";

const c = theme.colors;
type Tone = "info" | "success" | "warning" | "note" | "neutral" | "error";
const STATUS: Record<BookingStatus, { tone: Tone; icon: IconType }> = {
  pending_payment: { tone: "warning", icon: CreditCard },
  payment_failed: { tone: "error", icon: CreditCard },
  awaiting_approval: { tone: "warning", icon: Hourglass },
  approval_declined: { tone: "error", icon: CircleX },
  unassigned: { tone: "note", icon: CalendarCheck },
  assigned: { tone: "success", icon: UserRound },
  on_the_way: { tone: "success", icon: Navigation },
  running_late: { tone: "warning", icon: Clock },
  in_progress: { tone: "success", icon: Activity },
  completed: { tone: "success", icon: CircleCheck },
  cancelled: { tone: "neutral", icon: CalendarX2 },
  expired: { tone: "neutral", icon: CalendarX2 },
};
const LIVE: BookingStatus[] = ["on_the_way", "running_late", "in_progress"];
const CODE: BookingStatus[] = ["assigned", "on_the_way", "running_late", "in_progress"];

export default function Visit() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useBooking(String(id));
  const dates = useVisitDates();
  const labels = usePatientLabels();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const data = booking.data;
  const pro = data?.professional;
  const proName = pro?.name.split(" ")[0] ?? "";

  async function dial(target: "professional" | "care_team") {
    setError(null);
    try {
      const { dialNumber } = await api.bookings.call({ id: String(id), body: { target } });
      await Linking.openURL(`tel:${dialNumber}`);
    } catch {
      setError(t("visit.callFailed"));
    }
  }
  async function receipt() {
    try {
      const { url } = await api.bookings.receipt({ id: String(id) });
      await Linking.openURL(url);
    } catch {
      setError(t("common.error"));
    }
  }

  return (
    <Screen header={<HeaderBar title={t("visit.title", { id })} />}>
      {booking.isLoading && <Loading />}
      {booking.isError && !data && (
        <Note tone="error" title={t("common.error")}>
          <Btn kind="link" title={t("common.retry")} onPress={() => void booking.refetch()} style={styles.link} />
        </Note>
      )}
      {data && (
        <>
          <View style={styles.card}>
            <View style={styles.badgeRow}>
              <Badge tone={STATUS[data.status].tone} icon={STATUS[data.status].icon} label={data.headline} />
            </View>
            <CareText weight="bold" accessibilityRole="header" style={styles.service}>
              {data.services.map((value) => value.name).join(", ")}
            </CareText>
            <CareText style={styles.message} accessibilityLiveRegion="polite">
              {data.message}
            </CareText>
            {data.eta && data.status === "on_the_way" && (
              <>
                <View
                  style={styles.track}
                  accessibilityRole="progressbar"
                  accessibilityValue={{ min: 0, max: 100, now: Math.round(data.eta.progress * 100) }}
                >
                  <View style={[styles.trackFill, { width: `${Math.round(data.eta.progress * 100)}%` }]} />
                </View>
                <CareText style={styles.small}>{t("visit.distance", { km: data.eta.distanceKm })}</CareText>
              </>
            )}
            {data.status === "running_late" && (
              <View style={styles.lateActions}>
                {data.actions.canCall && (
                  <Btn kind="outline" compact icon={Phone} title={t("visit.callName", { name: proName })} onPress={() => void dial("professional")} />
                )}
                {data.actions.canCancel && (
                  <Btn kind="link" compact title={t("visit.cancelFree")} onPress={() => setCancelOpen(true)} />
                )}
              </View>
            )}
            {data.status === "completed" && data.actions.hasSummary && (
              <Btn
                testID="visit-summary"
                title={t("visit.viewSummary")}
                onPress={() => router.push({ pathname: "/booking/[id]/summary", params: { id: data.id } })}
              />
            )}
          </View>

          {!!data.visitCode && CODE.includes(data.status) && (
            <View style={styles.code} accessible accessibilityLabel={t("visit.codeA11y", { code: data.visitCode.split("").join(" ") })}>
              <CareText style={styles.small}>{t("visit.code")}</CareText>
              <CareText weight="bold" style={styles.codeDigits}>
                {data.visitCode.split("").join(" ")}
              </CareText>
              <CareText style={styles.body}>
                {t("visit.codeBody", { name: proName, patient: data.patient.fullName.split(" ")[0] })}
              </CareText>
            </View>
          )}

          {pro && (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/professional/[id]", params: { id: pro.id, booking: data.id } })}
              style={({ pressed }) => [styles.card, styles.pro, pressed && styles.pressed]}
            >
              <Avatar name={pro.name} size={64} />
              <View style={styles.flex}>
                <CareText weight="bold" style={styles.proName}>
                  {pro.name}
                </CareText>
                <CareText style={styles.body}>
                  {t("visit.proLine", { role: pro.role, qualification: pro.qualification, count: pro.yearsExperience })}
                </CareText>
                <View style={styles.checked}>
                  <ShieldCheck size={15} color={c.muted} />
                  <CareText style={[styles.small, styles.flex]}>
                    {t("visit.registrationChecked", { date: labels.date(pro.registrationCheckedOn) })}
                  </CareText>
                </View>
              </View>
            </Pressable>
          )}

          {data.timeline.length > 0 && (
            <View style={data.status === "cancelled" ? undefined : styles.card}>
              {data.status !== "cancelled" && (
                <CareText weight="semibold" style={styles.cardTitle}>
                  {t("visit.progress")}
                </CareText>
              )}
              {data.timeline.map((step, index) => (
                <Step
                  key={step.key}
                  label={step.label}
                  note={step.note ?? (step.state === "current" && step.at ? t("visit.now") : null)}
                  state={step.state}
                  late={step.key === "running_late" || (data.status === "running_late" && step.state === "current")}
                  last={index === data.timeline.length - 1}
                />
              ))}
            </View>
          )}

          <View style={styles.card}>
            <KeyValues
              rows={[
                [t("book.patient"), [data.patient.fullName, data.patient.age, labels.sex(data.patient.sex)].join(" · ")],
                [t("book.arrivalKey"), `${dates.short(data.window.start)}, ${data.window.label}`],
                [t("book.addressKey"), data.address.oneLine],
                [t("book.paymentKey"), data.payment.label],
              ]}
            />
            {["paid", "refund_started", "refunded"].includes(data.payment.state) && (
              <Btn kind="link" icon={ReceiptText} title={t("visit.receipt")} onPress={() => void receipt()} style={styles.link} />
            )}
          </View>

          <Actions booking={data} proName={proName} onCancel={() => setCancelOpen(true)} onDial={dial} />
          {!!error && <Note tone="error">{error}</Note>}
          {LIVE.includes(data.status) && <EmergencyBar />}

          {demoMode && !isReal("bookings") && !["completed", "cancelled", "expired", "approval_declined"].includes(data.status) && (
            <Pressable
              testID="demo-next-update"
              accessibilityRole="button"
              onPress={async () => {
                await mock.demo.nextUpdate(data.id);
                await queryClient.invalidateQueries({ queryKey: ["api"] });
              }}
              style={styles.demo}
            >
              <Sparkles size={16} color={c.muted} />
              <CareText style={styles.small}>{t("visit.demoNext")}</CareText>
            </Pressable>
          )}

          <CancelSheet booking={data} visible={cancelOpen} onClose={() => setCancelOpen(false)} />
        </>
      )}
    </Screen>
  );
}

function Actions({
  booking,
  proName,
  onCancel,
  onDial,
}: {
  booking: Booking;
  proName: string;
  onCancel: () => void;
  onDial: (target: "professional" | "care_team") => Promise<void>;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const rows: { key: string; node: (first: boolean) => ReactNode }[] = [];
  const icon = (Icon: IconType, color: string = c.primary) => <Icon size={24} color={color} strokeWidth={1.8} />;
  const live = LIVE.includes(booking.status) || booking.status === "assigned";

  if (booking.actions.canCall && booking.professional)
    rows.push({
      key: "call-pro",
      node: (first) => (
        <Row first={first} title={t("visit.callName", { name: proName })} subtitle={t("visit.numberPrivate")} left={icon(Phone)} chevron={false} onPress={() => void onDial("professional")} />
      ),
    });
  if (live)
    rows.push({
      key: "call-team",
      node: (first) => (
        <Row first={first} title={t("visit.callCareNest")} subtitle={t("visit.dutyManager")} left={icon(Headset)} chevron={false} onPress={() => void onDial("care_team")} />
      ),
    });
  if (booking.actions.canReschedule && !LIVE.includes(booking.status))
    rows.push({
      key: "reschedule",
      node: (first) => (
        <Row
          first={first}
          testID="visit-reschedule"
          title={t("visit.changeTime")}
          subtitle={t("visit.changeTimeHint")}
          left={icon(CalendarClock)}
          onPress={() => router.push({ pathname: "/booking/[id]/reschedule", params: { id: booking.id } })}
        />
      ),
    });
  if (booking.actions.canCancel && booking.status !== "running_late")
    rows.push({
      key: "cancel",
      node: (first) => (
        <Row first={first} testID="visit-cancel" danger title={t("visit.cancel")} subtitle={t("visit.cancelHint")} left={icon(CalendarX2, c.error)} onPress={onCancel} />
      ),
    });
  if (LIVE.includes(booking.status) || booking.status === "assigned" || booking.status === "completed")
    rows.push({
      key: "report",
      node: (first) => (
        <Row
          first={first}
          title={t("visit.report")}
          left={icon(Flag, c.error)}
          onPress={() => router.push({ pathname: "/report", params: { booking: booking.id } })}
        />
      ),
    });
  else if (!["cancelled", "expired"].includes(booking.status))
    rows.push({
      key: "help",
      node: (first) => <Row first={first} title={t("visit.help")} left={icon(Headset)} onPress={() => router.push("/help")} />,
    });
  if (!rows.length) return null;
  return <Group>{rows.map((row, index) => <View key={row.key}>{row.node(index === 0)}</View>)}</Group>;
}

function CancelSheet({ booking, visible, onClose }: { booking: Booking; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const money = useMoney();
  const dates = useVisitDates();
  const quote = useApiQuery(endpoints.bookings.cancellationQuote, { id: booking.id }, { enabled: visible });
  const cancel = useApiMutation(endpoints.bookings.cancel);
  return (
    <Sheet visible={visible} onClose={onClose} title={t("visit.cancelTitle")}>
      <CareText style={styles.body}>
        {t("visit.cancelLead", {
          service: booking.services.map((value) => value.name).join(", "),
          patient: booking.patient.fullName,
          when: `${dates.short(booking.window.start)}, ${booking.window.label}`,
        })}
      </CareText>
      {quote.isLoading && <Loading />}
      {quote.data && (
        <Note
          tone={quote.data.keptPaise > 0 ? "warning" : "success"}
          icon={IndianRupee}
          title={
            quote.data.keptPaise > 0
              ? t("visit.partRefund", { refund: money(quote.data.refundPaise), kept: money(quote.data.keptPaise) })
              : t("visit.fullRefund", { amount: money(quote.data.refundPaise) })
          }
        >
          {`${quote.data.explanation} ${quote.data.refundEta}`}
        </Note>
      )}
      {cancel.isError && <Note tone="error">{t("common.error")}</Note>}
      <Btn title={t("visit.keep")} onPress={onClose} />
      <Btn
        testID="visit-cancel-confirm"
        kind="danger"
        title={t("visit.cancel")}
        loading={cancel.isPending}
        disabled={!quote.data}
        onPress={() => cancel.mutate({ input: { id: booking.id, body: {} } }, { onSuccess: onClose })}
      />
    </Sheet>
  );
}

function Step({
  label,
  note,
  state,
  late,
  last,
}: {
  label: string;
  note: string | null;
  state: "done" | "current" | "upcoming";
  late?: boolean;
  last?: boolean;
}) {
  const ring = late ? c.warning : c.primary;
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View
          style={[
            styles.dot,
            state === "done" && styles.dotDone,
            state === "current" && { borderColor: ring, borderWidth: late ? 0 : 2, backgroundColor: late ? ring : c.surface },
          ]}
        >
          {state === "done" && <Check size={16} color="#FFFFFF" strokeWidth={3} />}
          {state === "current" && !late && <View style={styles.dotInner} />}
        </View>
        {!last && <View style={[styles.line, state === "done" && styles.lineDone]} />}
      </View>
      <View style={styles.stepBody}>
        <CareText weight={state === "upcoming" ? "regular" : "semibold"} style={[styles.stepTitle, state === "upcoming" && { color: c.muted }]}>
          {label}
        </CareText>
        {!!note && <CareText style={styles.small}>{note}</CareText>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  pressed: { opacity: 0.85 },
  card: {
    gap: 8,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  badgeRow: { flexDirection: "row" },
  service: { fontSize: 20, lineHeight: 27, color: c.text },
  message: { fontSize: 15.5, lineHeight: 22, color: c.muted },
  track: { height: 8, borderRadius: 4, backgroundColor: c.disabled, overflow: "hidden", marginTop: 6 },
  trackFill: { height: 8, borderRadius: 4, backgroundColor: c.primary },
  lateActions: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4, flexWrap: "wrap" },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  body: { fontSize: 15.5, lineHeight: 23, color: c.text },
  code: { gap: 4, padding: 18, borderRadius: 16, backgroundColor: c.infoSurface },
  codeDigits: { fontSize: 34, lineHeight: 44, letterSpacing: 6, color: c.text },
  pro: { flexDirection: "row", alignItems: "center", gap: 14 },
  proName: { fontSize: 17, color: c.text },
  checked: { flexDirection: "row", gap: 5, alignItems: "flex-start" },
  cardTitle: { fontSize: 17, color: c.text, marginBottom: 6 },
  step: { flexDirection: "row", gap: 14 },
  rail: { alignItems: "center", width: 28 },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: c.border,
    backgroundColor: c.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  dotDone: { backgroundColor: c.primary, borderColor: c.primary },
  dotInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: c.primary },
  line: { flex: 1, width: 2, backgroundColor: c.border, minHeight: 14 },
  lineDone: { backgroundColor: c.primary },
  stepBody: { flex: 1, paddingBottom: 14, gap: 2, paddingTop: 2 },
  stepTitle: { fontSize: 16.5, lineHeight: 23, color: c.text },
  demo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: c.control,
  },
});
