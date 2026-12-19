// 05 · Location
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { useRouter } from "expo-router";
import { LocateFixed, MapPin } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints } from "@carenest/shared";
import { addressAt, currentPosition } from "@/lib/native";
import { isReal } from "@/lib/api-runtime";
import { Group, HeaderBar, IconCircle, Lead, Note, Row, Screen, Title } from "@/components/kit";
import { useOnboarding } from "@/lib/onboarding";

export default function LocationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  async function locateMe() {
    setError("");
    setLocating(true);
    try {
      const position = await currentPosition();
      if (position === "denied") {
        setError(t("location.denied"));
        return;
      }
      if (position === "off") {
        setError(t("location.servicesOff"));
        return;
      }
      if (position === "unavailable") {
        setError(t("location.failed"));
        return;
      }
      // The phone's geocoder knows the real address. The demo API only has a sample one, so it is
      // asked only against a real server; otherwise the form opens with just the position to fill in.
      const found = (await addressAt(position)) ?? (isReal("catalogue") ? await api.request(endpoints.geo.reverse, position) : {});
      useOnboarding.setState({ address: { ...found, location: position } });
      router.push("/address");
    } catch {
      setError(t("location.failed"));
    } finally {
      setLocating(false);
    }
  }

  return (
    <Screen header={<HeaderBar title={t("location.title")} back={router.canGoBack()} />}>
      <Title>{t("location.whereTitle")}</Title>
      <Lead>{t("location.whereLead")}</Lead>
      <Group>
        <Row
          first
          testID="location-current"
          title={t("location.useLocation")}
          subtitle={t("location.useLocationHint")}
          left={<IconCircle icon={LocateFixed} size={56} />}
          right={locating ? <ActivityIndicator color={theme.colors.primary} /> : undefined}
          onPress={locating ? undefined : () => void locateMe()}
        />
        <Row
          testID="location-address"
          title={t("location.enterAddress")}
          subtitle={t("location.enterAddressHint")}
          left={<IconCircle icon={MapPin} size={56} />}
          onPress={() => {
            useOnboarding.setState({ address: null });
            router.push("/address");
          }}
        />
      </Group>
      {!!error && <Note tone="warning">{error}</Note>}
      <Note tone="info">{t("location.parentsNote")}</Note>
    </Screen>
  );
}
