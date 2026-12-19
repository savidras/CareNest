/** Booking confirmed (38). */
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CalendarDays, Check, CircleCheck, ClipboardCopy, ShieldCheck, X } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Footer, HeaderBar, IconCircle, KeyValues, Lead, Loading, Note, Screen, SectionTitle, Title } from "@/components/kit";
import { useMoney } from "@/components/catalogue";
import { useVisitDates } from "@/components/people";
import { useApiQuery } from "@/lib/api-hooks";
import { copyText } from "@/lib/native";

const c = theme.colors;
const stamp = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "");

export default function Confirmed() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const dates = useVisitDates();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useApiQuery(endpoints.bookings.get, { id: String(id) });
  const [copied, setCopied] = useState(false);
  const data = booking.data;
  const me = useApiQuery(endpoints.me.get, undefined);
  const self = !!data && data.patient.id === me.data?.selfPatientId;
  const firstName = data?.patient.fullName.split(" ")[0] ?? "";
  const approval = data?.status === "awaiting_approval";

  const calendar = () => {
    if (!data) return;
    const params = new URLSearchParams({
      action: "TEMPLATE",
      text: `CareNest: ${data.services.map((value) => value.name).join(", ")}`,
      dates: `${stamp(data.window.start)}/${stamp(data.window.end)}`,
      details: t("book.calendarDetails", { id: data.id, window: data.window.label }),
      location: data.address.oneLine,
    });
    void Linking.openURL(`https://calendar.google.com/calendar/render?${params.toString()}`);
  };

  return (
    <Screen
      header={<HeaderBar close={X} onBack={() => router.replace("/home")} />}
      footer={
        data && (
          <Footer>
            <Btn testID="confirmed-track" title={t("book.track")} onPress={() => router.replace({ pathname: "/booking/[id]", params: { id: data.id } })} />
            <Btn kind="outline" icon={CalendarDays} title={t("book.addCalendar")} onPress={calendar} />
          </Footer>
        )
      }
    >
      {!data ? (
        <Loading />
      ) : (
        <>
          <IconCircle icon={CircleCheck} tone="success" size={64} />
          <Title>{approval ? t("book.requestedFor", { name: data.patient.fullName }) : t("book.bookedFor", { name: data.patient.fullName })}</Title>
          <Lead>{approval
              ? t("book.approvalLead")
              : self
                ? t("book.messageLeadSelf")
                : t("book.messageLeadOther", { name: firstName })}</Lead>

          <View style={styles.card}>
            <View style={styles.idRow}>
              <View style={styles.flex}>
                <CareText style={styles.small}>{t("book.bookingId")}</CareText>
                <CareText weight="bold" selectable style={styles.id}>
                  {data.id}
                </CareText>
              </View>
              <Btn
                kind="link"
                compact
                icon={copied ? Check : ClipboardCopy}
                title={copied ? t("book.copied") : t("book.copy")}
                accessibilityLabel={t("book.copyId")}
                onPress={async () => {
                  if ((await copyText(data.id)) === "copied") setCopied(true);
                }}
              />
            </View>
            <KeyValues
              rows={[
                [t("book.service"), data.services.map((value) => value.name).join(", ")],
                [t("book.arrivalKey"), `${dates.short(data.window.start)}, ${data.window.label}`],
                [t("book.addressKey"), data.address.oneLine],
                [t("book.paymentKey"), data.payment.label || `${money(data.payment.totalPaise)}`],
              ]}
            />
          </View>

          <SectionTitle>{t("book.next")}</SectionTitle>
          <View>
            <Step done title={t("book.stepBooked")} body={t("book.justNow")} />
            {approval && <Step title={t("book.stepApproval")} body={t("book.stepApprovalBody")} />}
            <Step
              title={t("book.stepAssigned")}
              body={
                data.assignBy
                  ? t("book.stepAssignedBody", { time: dates.time(data.assignBy), day: dates.short(data.assignBy) })
                  : t("book.stepAssignedSoon")
              }
            />
            <Step last title={t("book.stepVisit")} body={t("book.stepVisitBody", { window: data.window.label })} />
          </View>
          <Note icon={ShieldCheck}>{t("book.refundPromise")}</Note>
        </>
      )}
    </Screen>
  );
}

function Step({ title, body, done, last }: { title: string; body: string; done?: boolean; last?: boolean }) {
  return (
    <View style={styles.step}>
      <View style={styles.rail}>
        <View style={[styles.dot, done && styles.dotDone]}>{done && <Check size={16} color="#FFFFFF" strokeWidth={3} />}</View>
        {!last && <View style={[styles.line, done && styles.lineDone]} />}
      </View>
      <View style={styles.stepBody}>
        <CareText weight="semibold" style={[styles.stepTitle, !done && { color: c.muted }]}>
          {title}
        </CareText>
        <CareText style={styles.small}>{body}</CareText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  card: {
    gap: 14,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  idRow: { flexDirection: "row", alignItems: "center" },
  id: { fontSize: 22, color: c.text, letterSpacing: 0.4 },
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
  line: { flex: 1, width: 2, backgroundColor: c.border, minHeight: 20 },
  lineDone: { backgroundColor: c.primary },
  stepBody: { flex: 1, paddingBottom: 18, gap: 2 },
  stepTitle: { fontSize: 16.5, lineHeight: 23, color: c.text },
});
