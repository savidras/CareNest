/** Cart (24) and cart with lab samples (25). One visit, one category. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { CalendarX2, Plus, ShoppingCart } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, CareIcon, Footer, HeaderBar, IconCircle, Loading, Note, Screen, Sheet } from "@/components/kit";
import { Stepper, useMoney } from "@/components/catalogue";
import { useApiQuery } from "@/lib/api-hooks";
import { useSession } from "@/lib/api-runtime";
import { cartCount, cartTotal, useCart } from "@/lib/cart";

const c = theme.colors;

export default function CartScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const signedIn = useSession((state) => !!state.session);
  const { lines, categorySlug, setQuantity } = useCart();
  const [policy, setPolicy] = useState(false);
  const categories = useApiQuery(endpoints.categories.list, undefined);
  const quote = useApiQuery(
    endpoints.quotes.create,
    { items: lines.map(({ serviceId, quantity, preferenceId }) => ({ serviceId, quantity, preferenceId })) },
    { enabled: lines.length > 0, placeholderData: (previous) => previous },
  );
  const iconKey =
    categorySlug === "urgent"
      ? "ambulance"
      : categories.data?.find((category) => category.slug === categorySlug)?.iconKey;
  const total = quote.data?.totalPaise ?? cartTotal(lines);

  if (!lines.length) {
    return (
      <Screen header={<HeaderBar title={t("cart.title")} />} contentStyle={styles.empty}>
        <IconCircle icon={ShoppingCart} size={64} />
        <CareText weight="bold" style={styles.emptyTitle}>
          {t("cart.empty")}
        </CareText>
        <CareText style={styles.muted}>{t("cart.emptyBody")}</CareText>
        <Btn title={t("cart.browse")} onPress={() => router.replace("/services")} style={styles.stretch} />
      </Screen>
    );
  }

  return (
    <Screen
      header={<HeaderBar title={t("cart.title")} />}
      footer={
        <Footer style={styles.footer}>
          <View style={styles.flex}>
            <CareText style={styles.muted}>{t("cart.items", { count: cartCount(lines) })}</CareText>
            <CareText weight="bold" style={styles.footerTotal}>
              {money(total)}
            </CareText>
          </View>
          <Btn
            testID="cart-continue"
            title={signedIn ? t("common.continue") : t("cart.signInContinue")}
            disabled={signedIn && !quote.data}
            onPress={() => router.push(signedIn ? "/book/patient" : "/sign-in")}
            style={styles.footerBtn}
          />
        </Footer>
      }
    >
      <View style={styles.category}>
        <CareIcon name={iconKey} size={72} />
        <View style={styles.flex}>
          <CareText weight="bold" style={styles.categoryName}>
            {t(`catalogue.categoryNames.${categorySlug}`, { defaultValue: "" })}
          </CareText>
          <CareText style={styles.muted}>{t("cart.oneVisit")}</CareText>
        </View>
      </View>

      <View style={styles.card}>
        {lines.map((line, index) => (
          <View key={line.serviceId} testID={`cart-line-${line.serviceId}`} style={[styles.line, index > 0 && styles.divider]}>
            <CareIcon name={line.imageKey} size={46} style={styles.lineIcon} />
            <View style={styles.flex}>
              <CareText weight="semibold" style={styles.lineName}>
                {line.name}
              </CareText>
              {!!line.preferenceLabel && <CareText style={styles.lineMeta}>{line.preferenceLabel}</CareText>}
              {line.quantity > 1 && line.priceUnit !== "lab_price_extra" && line.priceUnit !== "coordination_fee" && (
                <CareText style={styles.lineMeta}>{t(`cart.units.${line.priceUnit}`, { count: line.quantity })}</CareText>
              )}
            </View>
            <View style={styles.lineRight}>
              <Stepper
                name={line.name}
                quantity={line.quantity}
                allowsMore={line.allowsQuantity}
                onChange={(quantity) => setQuantity(line.serviceId, quantity)}
              />
              {line.priceUnit === "lab_price_extra" ? (
                <CareText style={styles.lineMeta}>{t("catalogue.labPriceExtra")}</CareText>
              ) : (
                <CareText weight="bold" style={styles.lineAmount}>
                  {money(line.unitPaise * line.quantity)}
                </CareText>
              )}
            </View>
          </View>
        ))}
      </View>

      {!!categorySlug && (
        <Btn
          kind="link"
          icon={Plus}
          title={t("cart.addMore", { category: t(`catalogue.categoryPhrases.${categorySlug}`) })}
          onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: categorySlug } })}
          style={styles.addMore}
        />
      )}

      <View style={styles.card}>
        <CareText weight="semibold" style={styles.summaryTitle}>
          {t("cart.summary")}
        </CareText>
        {signedIn && quote.isLoading && <Loading />}
        {signedIn && quote.isError && (
          <Note tone="error" title={t("cart.quoteFailed")}>
            <Btn kind="link" title={t("common.retry")} onPress={() => void quote.refetch()} style={styles.link} />
          </Note>
        )}
        {quote.data
          ? quote.data.lines.map((row, index) => (
              <SummaryRow
                key={`${row.label}-${index}`}
                label={row.label}
                value={row.amountPaise === null ? (row.note ?? t("cart.shownByLab")) : money(row.amountPaise)}
              />
            ))
          : !signedIn &&
            lines.map((line) => (
              <SummaryRow
                key={line.serviceId}
                label={line.quantity > 1 ? `${line.name} × ${line.quantity}` : line.name}
                value={line.priceUnit === "lab_price_extra" ? t("cart.shownByLab") : money(line.unitPaise * line.quantity)}
              />
            ))}
        {quote.data && <SummaryRow label={t("cart.travel")} value={money(quote.data.travelChargePaise)} />}
        <SummaryRow label={t("cart.total")} value={money(total)} strong />
        {!signedIn && <CareText style={styles.small}>{t("cart.signInNote")}</CareText>}
      </View>

      {quote.data && (
        <>
          <Note icon={CalendarX2} title={t("cart.freeCancel", { hours: quote.data.cancellationPolicy.freeUntilHoursBefore })}>
            <CareText style={styles.noteBody}>
              {t("cart.keptAfter", { amount: money(quote.data.cancellationPolicy.keptAfterPaise) })}{" "}
              <CareText weight="semibold" accessibilityRole="link" onPress={() => setPolicy(true)} style={styles.policyLink}>
                {t("cart.fullPolicy")}
              </CareText>
            </CareText>
          </Note>
          <CareText style={styles.small}>{quote.data.nextStepsText}</CareText>
          <Sheet visible={policy} onClose={() => setPolicy(false)} title={t("service.cancellation")}>
            <CareText style={styles.noteBody}>{quote.data.cancellationPolicy.text}</CareText>
            <Btn title={t("common.done")} onPress={() => setPolicy(false)} />
          </Sheet>
        </>
      )}
    </Screen>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.summaryRow}>
      <CareText weight={strong ? "bold" : "regular"} style={[styles.summaryLabel, strong && styles.strong]}>
        {label}
      </CareText>
      <CareText weight="bold" style={[styles.summaryValue, strong && styles.strong]}>
        {value}
      </CareText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  muted: { fontSize: 15, lineHeight: 21, color: c.muted },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  stretch: { alignSelf: "stretch", marginTop: 12 },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  empty: { alignItems: "center", justifyContent: "center", gap: 8 },
  emptyTitle: { fontSize: 20, color: c.text, marginTop: 10 },
  category: { flexDirection: "row", alignItems: "center", gap: 14 },
  categoryName: { fontSize: 18, lineHeight: 24, color: c.text },
  card: {
    padding: 18,
    gap: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  line: { flexDirection: "row", gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  lineIcon: { borderRadius: 23 },
  lineName: { fontSize: 16, lineHeight: 22, color: c.text },
  lineMeta: { fontSize: 13.5, lineHeight: 19, color: c.muted, marginTop: 2 },
  lineRight: { alignItems: "flex-end", gap: 8 },
  lineAmount: { fontSize: 16, color: c.text },
  addMore: { alignSelf: "flex-start", paddingHorizontal: 0, marginVertical: -6 },
  summaryTitle: { fontSize: 17.5, color: c.text, marginBottom: 4 },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 11,
    borderTopWidth: 1,
    borderTopColor: c.border,
  },
  summaryLabel: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
  summaryValue: { maxWidth: "45%", fontSize: 15.5, lineHeight: 22, color: c.text, textAlign: "right" },
  strong: { fontSize: 16.5 },
  noteBody: { fontSize: 15.5, lineHeight: 23, color: c.text },
  policyLink: { color: c.primary, textDecorationLine: "underline" },
  footer: { flexDirection: "row", alignItems: "center", gap: 16 },
  footerTotal: { fontSize: 20, color: c.text },
  footerBtn: { flex: 1.3 },
});
