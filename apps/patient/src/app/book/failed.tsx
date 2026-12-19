/** Payment failed (37): nothing taken, the slot is held for a few minutes. */
import { StyleSheet } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Clock, RefreshCw, TriangleAlert, X } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Footer, HeaderBar, IconCircle, Lead, Note, Screen, Title } from "@/components/kit";
import { useMoney } from "@/components/catalogue";
import { useNow, useVisitDates } from "@/components/people";
import { useApiQuery } from "@/lib/api-hooks";
import { useBookingDraft } from "@/lib/booking";

const c = theme.colors;

export default function PaymentFailed() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const dates = useVisitDates();
  const params = useLocalSearchParams<{ id: string; code?: string; reason?: string }>();
  const booking = useApiQuery(endpoints.bookings.get, { id: String(params.id) });
  const setDraft = useBookingDraft((state) => state.set);
  const now = useNow();
  const expired = params.code === "HOLD_EXPIRED" || booking.data?.status === "expired";
  const minutes = booking.data?.holdExpiresAt
    ? Math.max(0, Math.round((Date.parse(booking.data.holdExpiresAt) - now) / 60000))
    : 0;

  return (
    <Screen
      header={<HeaderBar title={t("book.payment")} close={X} onBack={() => router.replace("/cart")} />}
      footer={
        <Footer>
          {expired ? (
            <Btn
              title={t("book.pickAnother")}
              onPress={() => {
                setDraft({ window: null });
                router.replace("/book/time");
              }}
            />
          ) : (
            <>
              <Btn
                testID="payment-retry"
                icon={RefreshCw}
                title={booking.data ? t("book.tryAgainAmount", { amount: money(booking.data.payment.totalPaise) }) : t("common.retry")}
                onPress={() => router.replace("/book/paying")}
              />
              <Btn kind="outline" title={t("book.otherMethod")} onPress={() => router.replace("/book/review")} />
            </>
          )}
        </Footer>
      }
    >
      <IconCircle icon={TriangleAlert} tone="warning" size={64} />
      <Title>{expired ? t("book.expiredTitle") : t("book.failedTitle")}</Title>
      <Lead>
        {expired
          ? t("book.expiredBody")
          : `${params.reason || t("book.declined")} ${t("book.noMoneyTaken")}`}
      </Lead>
      {!expired && booking.data && minutes > 0 && (
        <Note icon={Clock}>
          <CareText style={styles.body}>
            {t("book.holding", {
              when: `${dates.short(booking.data.window.start)}, ${booking.data.window.label}`,
              count: minutes,
            })}
          </CareText>
        </Note>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 15.5, lineHeight: 23, color: c.text },
});
