// First run: find where care is needed from the phone's location, check we serve it, then move on.
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { CircleCheck, MapPin } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { AddressInput, endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, IconCircle, Note, Screen } from "@/components/kit";
import { isReal } from "@/lib/api-runtime";
import { addressAt, currentPosition } from "@/lib/native";
import { useOnboarding } from "@/lib/onboarding";

const ADVANCE_MS = 2500;

export default function DetectScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [place, setPlace] = useState<{ area: string; rest: string } | null>(null);
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const position = await currentPosition();
        if (!active) return;
        if (typeof position === "string") {
          setError(t(position === "denied" ? "location.denied" : position === "off" ? "location.servicesOff" : "location.failed"));
          return;
        }
        const found = (await addressAt(position)) ?? (isReal("catalogue") ? await api.request(endpoints.geo.reverse, position) : null);
        // Without a flat or house number the full address can't be saved; area + PIN is enough to check we serve it.
        const parsed = AddressInput.safeParse({ ...found, line1: found?.line1 || found?.area, label: "home", location: position });
        if (!active) return;
        if (!found || !parsed.success) {
          useOnboarding.setState({ address: { ...found, location: position } });
          router.replace("/address");
          return;
        }
        const check = await api.request(endpoints.serviceability.check, parsed.data);
        if (!active) return;
        useOnboarding.setState({ address: { ...found, label: "home", location: position }, check });
        if (!check.served) {
          useOnboarding.setState({ address: parsed.data });
          router.replace("/area");
          return;
        }
        if (found.line1) await api.request(endpoints.addresses.create, parsed.data).catch(() => undefined);
        if (!active) return;
        setPlace({ area: parsed.data.area, rest: `${parsed.data.city}, ${parsed.data.state} ${parsed.data.pinCode}, India` });
        advance.current = setTimeout(() => router.replace("/notifications"), ADVANCE_MS);
      } catch {
        if (active) setError(t("location.failed"));
      }
    })();
    return () => {
      active = false;
      clearTimeout(advance.current);
    };
  }, [attempt, router, t]);

  function changeAddress() {
    clearTimeout(advance.current);
    router.push("/address");
  }

  return (
    <Screen contentStyle={styles.center}>
      {error ? (
        <>
          <Note tone="warning">{error}</Note>
          <Btn
            testID="detect-enter"
            title={t("location.enterAddress")}
            onPress={() => {
              useOnboarding.setState({ address: null });
              router.push("/address");
            }}
          />
          <Btn
            kind="link"
            title={t("common.retry")}
            style={styles.self}
            onPress={() => {
              setError("");
              setAttempt((value) => value + 1);
            }}
          />
        </>
      ) : place ? (
        <View style={styles.found} accessibilityLiveRegion="polite">
          <View style={styles.ringOuter}>
            <View style={styles.ringInner}>
              <IconCircle icon={CircleCheck} size={88} />
            </View>
          </View>
          <CareText style={styles.careAt}>{t("detect.careAt")}</CareText>
          <CareText weight="bold" accessibilityRole="header" style={styles.area}>
            {place.area}
          </CareText>
          <CareText style={styles.rest}>{place.rest}</CareText>
          <View style={styles.detected}>
            <MapPin size={16} color={theme.colors.muted} />
            <CareText style={styles.detectedText}>{t("detect.detected")}</CareText>
          </View>
          <Btn testID="detect-change" kind="link" title={t("detect.change")} onPress={changeAddress} style={styles.self} />
        </View>
      ) : (
        <View style={styles.found}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <CareText style={styles.careAt}>{t("detect.finding")}</CareText>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: "center" },
  self: { alignSelf: "center" },
  found: { alignItems: "center", gap: 8 },
  ringOuter: { padding: 22, borderRadius: 999, backgroundColor: "rgba(0,128,124,0.06)", marginBottom: 16 },
  ringInner: { padding: 16, borderRadius: 999, backgroundColor: "rgba(0,128,124,0.1)" },
  careAt: { fontSize: 16, color: theme.colors.muted, textAlign: "center" },
  area: { fontSize: 32, lineHeight: 40, letterSpacing: -0.6, color: theme.colors.text, textAlign: "center" },
  rest: { fontSize: 16.5, lineHeight: 24, color: theme.colors.text, textAlign: "center" },
  detected: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  detectedText: { fontSize: 14.5, color: theme.colors.muted },
});
