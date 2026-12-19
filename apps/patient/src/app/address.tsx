// 06 · Address form
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { AddressInput, endpoints, type AddressLabel } from "@carenest/shared";
import { ApiError } from "@carenest/api-client";
import { CareText } from "@/components/care-text";
import { Btn, Field, Footer, HeaderBar, Note, Pill, Screen } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";
import { isReal } from "@/lib/api-runtime";
import { useOnboarding } from "@/lib/onboarding";

type Draft = {
  line1: string;
  area: string;
  landmark: string;
  city: string;
  pinCode: string;
  state: string;
  label: AddressLabel;
};

export default function AddressScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const initial = useOnboarding.getState().address;
  const [draft, setDraft] = useState<Draft>({
    line1: initial?.line1 ?? "",
    area: initial?.area ?? "",
    landmark: initial?.landmark ?? "",
    city: initial?.city ?? "",
    pinCode: initial?.pinCode ?? "",
    state: initial?.state ?? "",
    label: initial?.label ?? "home",
  });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState("");
  const check = useApiMutation(endpoints.serviceability.check);
  const set = (key: keyof Draft) => (value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const missing = (key: keyof Draft, min = 2) => touched && draft[key].trim().length < min ? t("address.requiredField") : undefined;
  const pinError = touched && !/^\d{6}$/.test(draft.pinCode) ? t("address.invalidPin") : undefined;

  async function submit() {
    setTouched(true);
    setError("");
    const parsed = AddressInput.safeParse({
      ...draft,
      line1: draft.line1.trim(),
      area: draft.area.trim(),
      landmark: draft.landmark.trim() || undefined,
      city: draft.city.trim(),
      state: draft.state.trim(),
      location: initial?.location,
    });
    if (!parsed.success || !draft.city.trim() || !draft.state.trim()) return;
    try {
      const result = await check.mutateAsync({ input: parsed.data });
      useOnboarding.setState({ address: parsed.data, check: result });
      router.push("/area");
    } catch (cause) {
      setError(cause instanceof ApiError && cause.code === "OFFLINE" ? t("common.offline") : t("common.error"));
    }
  }

  return (
    <Screen
      header={<HeaderBar title={t("address.title")} />}
      footer={
        <Footer>
          <Btn testID="address-submit" title={t("address.check")} loading={check.isPending} onPress={() => void submit()} />
        </Footer>
      }
    >
      <Field label={t("address.line1")} value={draft.line1} onChangeText={set("line1")} error={missing("line1", 3)} autoComplete="street-address" />
      <Field label={t("address.area")} value={draft.area} onChangeText={set("area")} error={missing("area")} />
      <Field label={t("address.landmark")} optional hint={t("address.landmarkHint")} value={draft.landmark} onChangeText={set("landmark")} />
      <View style={styles.pair}>
        <View style={styles.city}>
          <Field label={t("address.city")} value={draft.city} onChangeText={set("city")} error={missing("city")} autoComplete="postal-address-locality" />
        </View>
        <View style={styles.pin}>
          <Field
            testID="address-pin"
            label={t("address.pinCode")}
            value={draft.pinCode}
            onChangeText={(value) => set("pinCode")(value.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            error={pinError}
            autoComplete="postal-code"
          />
        </View>
      </View>
      <Field label={t("address.state")} value={draft.state} onChangeText={set("state")} error={missing("state")} autoComplete="postal-address-region" />
      <View style={styles.labels}>
        {(["home", "parents", "other"] as const).map((label) => (
          <Pill key={label} label={t(`address.${label}`)} selected={draft.label === label} onPress={() => set("label")(label)} />
        ))}
      </View>
      {!isReal("catalogue") && <CareText style={styles.demo}>{t("address.demoPin")}</CareText>}
      {!!error && <Note tone="error">{error}</Note>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  city: { flex: 1.9 },
  pin: { flex: 1 },
  labels: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  demo: { fontSize: 14.5, color: theme.colors.muted, marginTop: -8 },
});
