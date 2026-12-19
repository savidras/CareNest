// 07 · Area served   /   08 · Area not served
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { Bell, CircleCheck } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { AddressInput, endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import {
  Btn,
  Footer,
  HeaderBar,
  IconCircle,
  Note,
  Screen,
  Title,
} from "@/components/kit";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";
import { useSession } from "@/lib/api-runtime";
import { HOME_ROUTE, useOnboarding } from "@/lib/onboarding";

export default function AreaScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { address, check } = useOnboarding();
  const signedIn = useSession((state) => !!state.session);
  const me = useApiQuery(endpoints.me.get, undefined);
  const save = useApiMutation(endpoints.addresses.create);
  const waitlist = useApiMutation(endpoints.serviceability.waitlist);
  const [error, setError] = useState("");
  const parsed = AddressInput.safeParse(address);
  if (!check || !parsed.success) return <Redirect href="/location" />;
  const value = parsed.data;
  const cities = joinList(
    check.servedCities,
    i18n.language.startsWith("hi") ? "और" : "and",
  );

  async function proceed() {
    setError("");
    try {
      if (!signedIn) return router.replace(HOME_ROUTE);
      await save.mutateAsync({ input: value });
      router.replace(useOnboarding.getState().welcome ? "/notifications" : HOME_ROUTE);
    } catch {
      setError(t("common.error"));
    }
  }

  async function notify() {
    if (!me.data) {
      router.push("/sign-in");
      return;
    }
    try {
      await waitlist.mutateAsync({
        input: { pinCode: value.pinCode, phone: me.data.phone },
      });
    } catch {
      setError(t("common.error"));
    }
  }

  if (!check.served)
    return (
      <Screen header={<HeaderBar title={t("location.title")} />}>
        <Note
          tone="warning"
          title={t("area.notServedTitle", { pin: value.pinCode })}
        >
          {t("area.notServedBody", { cities })}
        </Note>
        {waitlist.isSuccess ? (
          <Note tone="success">{t("area.notified")}</Note>
        ) : (
          <Btn
            testID="area-notify"
            kind="outline"
            icon={Bell}
            title={t("area.notify")}
            loading={waitlist.isPending}
            onPress={() => void notify()}
            style={styles.tight}
          />
        )}
        <Btn
          kind="link"
          title={t("area.differentAddress")}
          onPress={() => router.back()}
          style={styles.tight}
        />
        {!!error && <Note tone="error">{error}</Note>}
      </Screen>
    );

  return (
    <Screen
      header={<HeaderBar title={t("location.title")} />}
      footer={
        <Footer>
          <Btn
            testID="area-continue"
            title={t("common.continue")}
            loading={save.isPending}
            onPress={() => void proceed()}
          />
        </Footer>
      }
    >
      <View style={styles.allSet}>
        <IconCircle icon={CircleCheck} tone="success" size={96} />
        <Title>{t("area.allSet")}</Title>
      </View>
      <Note
        tone="success"
        title={t("area.servedTitle", { area: check.areaName ?? value.pinCode })}
      >
        {t("area.servedBody", { count: check.availableCategorySlugs.length })}
      </Note>
      <View style={styles.card}>
        <CareText style={styles.caption}>{t("area.visitAddress")}</CareText>
        <CareText weight="semibold" style={styles.label}>
          {t(`address.${value.label}`)}
        </CareText>
        <CareText style={styles.address}>
          {[
            value.line1,
            value.area,
            value.city,
            `${value.state} ${value.pinCode}`,
          ].join(", ")}
        </CareText>
        {!!value.landmark && (
          <CareText style={styles.landmark}>
            {t("area.landmarkLine", { landmark: value.landmark })}
          </CareText>
        )}
      </View>
      {!!error && <Note tone="error">{error}</Note>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tight: { marginTop: -8 },
  allSet: { alignItems: "center", gap: 4, marginBottom: 4 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 20,
    gap: 4,
  },
  caption: { fontSize: 14.5, color: theme.colors.muted },
  label: { fontSize: 18, color: theme.colors.text, marginTop: 6 },
  address: { fontSize: 16.5, lineHeight: 24, color: theme.colors.muted },
  landmark: { fontSize: 14.5, lineHeight: 21, color: theme.colors.muted },
});

// Hermes (React Native's engine) has no Intl.ListFormat, so join "A, B and C" by hand.
function joinList(items: readonly string[], and: string) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${and} ${items[items.length - 1]}`;
}
