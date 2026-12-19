/** Payment processing (36). Pays the draft booking, then opens confirmed (38) or failed (37). */
import { useEffect, useRef } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api, ApiError } from "@carenest/api-client";
import { CareText } from "@/components/care-text";
import { DemoChip, Screen } from "@/components/kit";
import { useBookingDraft } from "@/lib/booking";
import { useCart } from "@/lib/cart";

const c = theme.colors;

export default function Paying() {
  const { t } = useTranslation();
  const router = useRouter();
  const draft = useBookingDraft();
  const started = useRef(false);

  // Leaving mid-payment could double-charge on a retry, so the back button waits here.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (started.current || !draft.bookingId) return;
    started.current = true;
    const id = draft.bookingId;
    void (async () => {
      try {
        const order = await api.bookings.pay({ id, body: { method: draft.method } });
        if (!order.simulated) throw new Error("Live payments need the Razorpay checkout, which this build doesn't include.");
        await api.payments.clientResult({
          id: order.paymentId,
          body: {
            razorpayPaymentId: `pay_sim_${Date.now()}`,
            razorpayOrderId: order.orderId,
            razorpaySignature: "simulated",
          },
        });
        useCart.getState().clear();
        draft.reset();
        router.replace({ pathname: "/book/confirmed", params: { id } });
      } catch (cause) {
        router.replace({
          pathname: "/book/failed",
          params: {
            id,
            code: cause instanceof ApiError ? cause.code : "PAYMENT_FAILED",
            reason: cause instanceof Error ? cause.message : "",
          },
        });
      }
    })();
  }, [draft, router]);

  return (
    <Screen contentStyle={styles.content} scroll={false}>
      <View style={styles.center} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={c.primary} />
        <CareText weight="bold" accessibilityRole="header" style={styles.title}>
          {t(`book.waiting.${draft.method}`)}
        </CareText>
        <CareText style={styles.body}>{t(`book.waitingBody.${draft.method}`)}</CareText>
        <View>
          <DemoChip label={t("book.simulated")} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "flex-start", paddingTop: 120 },
  center: { alignItems: "center", gap: 12 },
  title: { fontSize: 22, lineHeight: 29, color: c.text, textAlign: "center", marginTop: 12 },
  body: { fontSize: 16.5, lineHeight: 24, color: c.muted, textAlign: "center" },
});
