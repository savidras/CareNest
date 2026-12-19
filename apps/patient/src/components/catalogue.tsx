/** Catalogue building blocks shared by Home (10), Services (12–14), category pages (15–22) and cart (24–25). */
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, Minus, Plus, Trash2 } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints, type ServiceCard } from "@carenest/shared";
import { CareText, useCareFonts } from "./care-text";
import { Badge, Btn, CareIcon, OrderBadge, Radio, Sheet } from "./kit";
import { cartCount, cartTotal, useCart } from "@/lib/cart";

const c = theme.colors;

export function useMoney() {
  const { i18n } = useTranslation();
  const format = new Intl.NumberFormat(i18n.language.startsWith("hi") ? "hi-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
  return (paise: number) => format.format(paise / 100);
}

export function usePriceLabel() {
  const { t } = useTranslation();
  const money = useMoney();
  return (service: Pick<ServiceCard, "pricePaise" | "priceUnit">) =>
    service.priceUnit === "per_month"
      ? t("catalogue.perMonth", { price: money(service.pricePaise) })
      : money(service.pricePaise);
}

/**
 * "Choose a type" chip artwork. The API has no icon per subcategory, so chips use the first
 * service's artwork, except where the design shows a different PDF icon.
 */
const subcategoryOverrides: Record<string, string> = {
  "injections-iv:3": "lungs",
  "tests-at-home:1": "heart-ecg",
  "tests-at-home:2": "xray",
  "equipment:3": "bp-gauge",
  "urgent:0": "alarm-clock",
  "urgent:1": "ambulance",
  "physiotherapy:1": "stitches",
};
export const subcategoryIcon = (slug: string, index: number, fallback?: string) =>
  subcategoryOverrides[`${slug}:${index}`] ?? fallback ?? "nurse-cap";

/* ───────── Quantity stepper (bin when 1, minus when more) ───────── */

export function Stepper({
  quantity,
  onChange,
  allowsMore,
  name,
}: {
  quantity: number;
  onChange: (quantity: number) => void;
  allowsMore: boolean;
  name: string;
}) {
  const { t } = useTranslation();
  const fonts = useCareFonts();
  const Less = quantity <= 1 ? Trash2 : Minus;
  return (
    <View style={styles.stepper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={quantity <= 1 ? t("cart.remove", { name }) : t("cart.less", { name })}
        hitSlop={6}
        onPress={() => onChange(quantity - 1)}
        style={styles.stepBtn}
      >
        <Less size={20} color={c.primary} strokeWidth={2} />
      </Pressable>
      <CareText style={[styles.stepCount, { fontFamily: fonts.bold }]} accessibilityLabel={t("cart.quantity", { count: quantity })}>
        {quantity}
      </CareText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("cart.more", { name })}
        accessibilityState={{ disabled: !allowsMore }}
        disabled={!allowsMore}
        hitSlop={6}
        onPress={() => onChange(quantity + 1)}
        style={styles.stepBtn}
      >
        <Plus size={20} color={allowsMore ? c.primary : c.faint} strokeWidth={2} />
      </Pressable>
    </View>
  );
}

/* ───────── Add-to-cart flow: preference sheet (21) and new-cart sheet (22) ───────── */

export function useAddToCart() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const cart = useCart();
  const [pending, setPending] = useState<ServiceCard | null>(null);
  const [preferences, setPreferences] = useState<{ id: string; label: string; pricePaise: number }[]>([]);
  const [conflict, setConflict] = useState<{ service: ServiceCard; preference?: { id: string; label: string; pricePaise: number } } | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  function commit(service: ServiceCard, preference?: { id: string; label: string; pricePaise: number }) {
    if (cart.categorySlug && cart.categorySlug !== service.categorySlug && cart.lines.length) {
      setConflict({ service, preference });
      return;
    }
    cart.add(service, preference);
  }

  async function add(service: ServiceCard) {
    if (!service.hasPreferences) return commit(service);
    const detail = await api.request(endpoints.services.get, { id: service.id });
    setPreferences(detail.preferences);
    setNote(detail.preferenceNote);
    setChoice(null);
    setPending(service);
  }

  const phrase = (slug: string | null) => (slug ? t(`catalogue.categoryPhrases.${slug}`, { defaultValue: slug }) : "");

  const sheets = (
    <>
      <Sheet visible={!!pending} onClose={() => setPending(null)} title={pending?.name ?? ""}>
        <CareText style={styles.sheetLead}>{note ?? t("catalogue.preferenceLead")}</CareText>
        {preferences.map((option) => (
          <Radio
            key={option.id}
            testID={`preference-${option.id}`}
            selected={choice === option.id}
            label={option.label}
            onPress={() => {
              setChoice(option.id);
              if (pending) commit(pending, option);
              setPending(null);
            }}
            right={<CareText weight="bold" style={styles.sheetPrice}>{money(option.pricePaise)}</CareText>}
          />
        ))}
        <Btn kind="link" title={t("common.cancel")} onPress={() => setPending(null)} />
      </Sheet>
      <Sheet visible={!!conflict} onClose={() => setConflict(null)} title={t("cart.newCartTitle")}>
        <CareText style={styles.sheetLead}>
          {t("cart.newCartBody", {
            current: phrase(cart.categorySlug),
            next: phrase(conflict?.service.categorySlug ?? null),
          })}
        </CareText>
        <Btn title={t("cart.keep")} onPress={() => setConflict(null)} />
        <Btn
          kind="outline"
          title={t("cart.clearAndAdd", { name: conflict?.service.name ?? "" })}
          onPress={() => {
            if (conflict) cart.replaceWith(conflict.service, conflict.preference);
            setConflict(null);
          }}
        />
      </Sheet>
    </>
  );
  return { add, commit, sheets, open: () => router.push("/cart") };
}

/* ───────── List row (12/13/15–20) ───────── */

export function ServiceRow({ service, onAdd }: { service: ServiceCard; onAdd: (service: ServiceCard) => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const price = usePriceLabel();
  const line = useCart((state) => state.lines.find((value) => value.serviceId === service.id));
  const setQuantity = useCart((state) => state.setQuantity);
  return (
    <View style={styles.card}>
      <Pressable
        testID={`service-${service.id}`}
        accessibilityRole="link"
        accessibilityLabel={service.name}
        onPress={() => router.push({ pathname: "/service/[id]", params: { id: service.id } })}
        style={({ pressed }) => [styles.cardLink, pressed && styles.pressed]}
      >
        <CareIcon name={service.imageKey} size={64} />
        <View style={styles.cardBody}>
          <CareText weight="semibold" style={styles.cardTitle}>
            {service.name}
          </CareText>
          <CareText style={styles.meta}>
            <CareText weight="bold" style={styles.price}>
              {service.priceUnit === "lab_price_extra" ? t("catalogue.labPriceExtra") : price(service)}
            </CareText>
            {" · "}
            {service.durationLabel}
          </CareText>
          <View style={styles.badgeRow}>
            <OrderBadge order={service.order} />
          </View>
        </View>
      </Pressable>
      {line ? (
        <Stepper
          name={service.name}
          quantity={line.quantity}
          allowsMore={service.allowsQuantity}
          onChange={(quantity) => setQuantity(service.id, quantity)}
        />
      ) : (
        <Btn
          testID={`add-${service.id}`}
          kind="outline"
          compact
          title={t("catalogue.add")}
          accessibilityLabel={t("catalogue.addNamed", { name: service.name })}
          onPress={() => onAdd(service)}
          style={styles.addBtn}
        />
      )}
    </View>
  );
}

/* ───────── Horizontal card (Home: most booked / for parents) ───────── */

export function ServiceTile({ service, onAdd, warm }: { service: ServiceCard; onAdd: (service: ServiceCard) => void; warm?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const price = usePriceLabel();
  const line = useCart((state) => state.lines.find((value) => value.serviceId === service.id));
  const setQuantity = useCart((state) => state.setQuantity);
  return (
    <View style={styles.tileCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={service.name}
        onPress={() => router.push({ pathname: "/service/[id]", params: { id: service.id } })}
      >
        <View style={[styles.tileArt, warm && { backgroundColor: c.surface }]}>
          {service.popular && !warm && (
            <View style={styles.popular}>
              <Badge tone="info" label={t("catalogue.popular")} />
            </View>
          )}
          <CareIcon name={service.imageKey} size={96} tile={false} />
        </View>
        <CareText weight="semibold" numberOfLines={2} style={styles.tileTitle}>
          {service.name}
        </CareText>
        <CareText weight="bold" style={styles.tilePrice}>
          {price(service)}
        </CareText>
      </Pressable>
      {line ? (
        <Stepper name={service.name} quantity={line.quantity} allowsMore={service.allowsQuantity} onChange={(q) => setQuantity(service.id, q)} />
      ) : (
        <Btn kind="outline" compact title={t("catalogue.add")} accessibilityLabel={t("catalogue.addNamed", { name: service.name })} onPress={() => onAdd(service)} style={styles.tileAdd} />
      )}
    </View>
  );
}

/* ───────── Sticky "2 items · ₹998  View cart ›" ───────── */

export function CartBar() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const lines = useCart((state) => state.lines);
  if (!lines.length) return null;
  return (
    <View style={styles.cartBarWrap}>
      <Pressable
        testID="cart-bar"
        accessibilityRole="button"
        onPress={() => router.push("/cart")}
        style={({ pressed }) => [styles.cartBar, pressed && { backgroundColor: c.primaryPressed }]}
      >
        <CareText weight="bold" style={styles.cartBarText}>
          {t("cart.items", { count: cartCount(lines) })} · {money(cartTotal(lines))}
        </CareText>
        <CareText style={styles.cartBarLink}>{t("cart.view")}</CareText>
        <ChevronRight size={20} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: c.primary,
    backgroundColor: c.selected,
    borderRadius: 12,
    minHeight: 46,
    paddingHorizontal: 2,
  },
  stepBtn: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  stepCount: { minWidth: 24, textAlign: "center", fontSize: 17, color: c.primary },
  sheetLead: { fontSize: 15.5, lineHeight: 22, color: c.muted },
  sheetPrice: { fontSize: 16, color: c.text },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  pressed: { opacity: 0.85 },
  cardLink: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14 },
  cardBody: { flex: 1, gap: 4 },
  badgeRow: { flexDirection: "row" },
  cardTitle: { fontSize: 16.5, lineHeight: 22, color: c.text },
  meta: { fontSize: 14.5, color: c.muted },
  price: { fontSize: 14.5, color: c.text },
  addBtn: { minWidth: 76 },
  tileCard: { width: 150, gap: 6 },
  tileArt: {
    height: 116,
    borderRadius: 16,
    backgroundColor: c.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  popular: { position: "absolute", top: 8, left: 8, zIndex: 1 },
  tileTitle: { fontSize: 15, lineHeight: 20, color: c.text, marginTop: 6, minHeight: 40 },
  tilePrice: { fontSize: 15, color: c.text },
  tileAdd: { alignSelf: "flex-start", minWidth: 76 },
  cartBarWrap: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: c.background },
  cartBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 56,
    borderRadius: 14,
    paddingHorizontal: 18,
    backgroundColor: c.primary,
  },
  cartBarText: { flex: 1, color: "#FFFFFF", fontSize: 17 },
  cartBarLink: { color: "#FFFFFF", fontSize: 16 },
});
