/** Service details (26: with preference, 27: needs doctor's order and approval). */
import { useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CalendarX2, ChevronDown, ChevronUp, FileText, Plus, Share2, ShieldCheck, ShoppingCart } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { Badge, Btn, CareIcon, Footer, HeaderBar, KeyValues, Loading, Note, Radio, Screen } from "@/components/kit";
import { useAddToCart, useMoney, usePriceLabel } from "@/components/catalogue";
import { useService } from "@/lib/api-hooks";
import { useCart } from "@/lib/cart";

const c = theme.colors;

export default function ServiceScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const service = useService(String(id));
  const money = useMoney();
  const priceLabel = usePriceLabel();
  const { commit, sheets } = useAddToCart();
  const inCart = useCart((state) => state.lines.some((line) => line.serviceId === id));
  const [choice, setChoice] = useState<string | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);
  const data = service.data;
  const preference = data?.preferences.find((option) => option.id === choice) ?? data?.preferences[0];
  const pricePaise = preference?.pricePaise ?? data?.pricePaise ?? 0;
  const price = data
    ? data.priceUnit === "lab_price_extra"
      ? t("catalogue.labPriceExtra")
      : priceLabel({ pricePaise, priceUnit: data.priceUnit })
    : "";

  return (
    <Screen
      header={
        <HeaderBar
          title={data ? t(`catalogue.categoryNames.${data.categorySlug}`, { defaultValue: "" }) : ""}
          right={
            data && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("service.share")}
                hitSlop={8}
                onPress={() => void Share.share({ message: t("service.shareText", { name: data.name, price }) })}
                style={styles.headerIcon}
              >
                <Share2 size={23} color={c.text} strokeWidth={1.9} />
              </Pressable>
            )
          }
        />
      }
      footer={
        data && (
          <Footer style={styles.footer}>
            <View style={styles.flex}>
              <CareText style={styles.footerLabel}>{t("service.price")}</CareText>
              <CareText weight="bold" style={styles.footerPrice}>
                {price}
              </CareText>
            </View>
            {inCart ? (
              <Btn
                testID="service-view-cart"
                kind="outline"
                icon={ShoppingCart}
                title={t("service.inCart")}
                onPress={() => router.push("/cart")}
                style={styles.footerBtn}
              />
            ) : (
              <Btn
                testID="service-add"
                icon={Plus}
                title={t("service.addToCart")}
                onPress={() => commit(data, data.preferences.length ? preference : undefined)}
                style={styles.footerBtn}
              />
            )}
          </Footer>
        )
      }
    >
      {service.isLoading && <Loading />}
      {service.isError && (
        <Note tone="error" title={t("services.notFound")}>
          <Btn kind="link" title={t("common.retry")} onPress={() => void service.refetch()} style={styles.link} />
        </Note>
      )}
      {data && (
        <>
          <View style={styles.art}>
            <CareIcon name={data.imageKey} size={150} tile={false} />
          </View>
          <View style={styles.titleBlock}>
            <CareText weight="bold" accessibilityRole="header" style={styles.title}>
              {data.name}
            </CareText>
            <CareText style={styles.meta}>
              <CareText weight="bold" style={styles.metaPrice}>
                {price}
              </CareText>
              {" · "}
              {data.durationLabel}
            </CareText>
            {data.order !== "none" && (
              <View style={styles.badges}>
                <Badge tone="note" icon={FileText} label={t("catalogue.prescriptionNeeded")} />
                {data.order === "doctors_order_and_approval" && (
                  <Badge tone="warning" icon={ShieldCheck} label={t("catalogue.clinicalApproval")} />
                )}
              </View>
            )}
            <CareText style={styles.description}>{data.description}</CareText>
          </View>

          {data.preferences.length > 0 && (
            <View style={styles.card} accessibilityRole="radiogroup">
              <CareText weight="semibold" style={styles.cardTitle}>
                {t("service.preference")}
              </CareText>
              {data.preferences.map((option) => (
                <Radio
                  key={option.id}
                  testID={`preference-${option.id}`}
                  selected={preference?.id === option.id}
                  label={option.label}
                  onPress={() => setChoice(option.id)}
                  right={
                    <CareText weight="bold" style={styles.optionPrice}>
                      {money(option.pricePaise)}
                    </CareText>
                  }
                />
              ))}
              {!!data.preferenceNote && <CareText style={styles.small}>{data.preferenceNote}</CareText>}
            </View>
          )}

          <View style={styles.card}>
            <KeyValues
              rows={[
                [t("service.whoComes"), data.whoComes],
                [t("service.time"), data.durationLabel],
                [t("service.price"), price],
              ]}
            />
          </View>

          {!!data.approvalNote && (
            <Note tone="warning" icon={ShieldCheck} title={t("service.clinicianFirst")}>
              {data.approvalNote}
            </Note>
          )}
          {data.notForEmergencies && (
            <Note tone="error" title={t("service.notEmergency")}>
              {t("service.notEmergencyBody")}
            </Note>
          )}

          <View style={[styles.card, styles.accordion]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: policyOpen }}
              onPress={() => setPolicyOpen((open) => !open)}
              style={styles.accordionHead}
            >
              <CalendarX2 size={24} color={c.text} strokeWidth={1.8} />
              <CareText weight="semibold" style={[styles.cardTitle, styles.flex]}>
                {t("service.cancellation")}
              </CareText>
              {policyOpen ? <ChevronUp size={22} color={c.text} /> : <ChevronDown size={22} color={c.text} />}
            </Pressable>
            {policyOpen && <CareText style={styles.policy}>{data.cancellationPolicy.text}</CareText>}
          </View>
        </>
      )}
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  art: {
    height: 210,
    borderRadius: 20,
    backgroundColor: c.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  titleBlock: { gap: 6 },
  title: { fontSize: 26, lineHeight: 33, letterSpacing: -0.5, color: c.text },
  meta: { fontSize: 16, lineHeight: 23, color: c.muted },
  metaPrice: { fontSize: 16, color: c.text },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  description: { fontSize: 16, lineHeight: 24, color: c.muted },
  card: {
    gap: 6,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  cardTitle: { fontSize: 17, lineHeight: 24, color: c.text },
  optionPrice: { fontSize: 16, color: c.text },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  accordion: { paddingVertical: 4 },
  accordionHead: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  policy: { fontSize: 15.5, lineHeight: 23, color: c.muted, paddingBottom: 14 },
  footer: { flexDirection: "row", alignItems: "center", gap: 16 },
  footerLabel: { fontSize: 14, color: c.muted },
  footerPrice: { fontSize: 20, color: c.text },
  footerBtn: { flex: 1.3 },
});
