// Splash: logo and a small loading animation, then login (or Home when already signed in).
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { HouseHeart } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { useSession } from "@/lib/api-runtime";
import { HOME_ROUTE } from "@/lib/onboarding";

const SPLASH_MS = 1800;
const BRAND = theme.colors.primary; // the app green used on Home and every other screen

export default function SplashRoute() {
  const { t } = useTranslation();
  const router = useRouter();
  const [dot, setDot] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => setDot((value) => (value + 1) % 3), 350);
    const done = setTimeout(
      () => router.replace(useSession.getState().session ? HOME_ROUTE : "/sign-in"),
      SPLASH_MS,
    );
    return () => {
      clearInterval(tick);
      clearTimeout(done);
    };
  }, [router]);

  return (
    <View style={styles.screen} accessible accessibilityLabel={`CareNest. ${t("splash.tagline")}. ${t("splash.loading")}`}>
      <StatusBar style="light" />
      {[520, 400, 280].map((size) => (
        <View key={size} style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]} />
      ))}
      <View style={styles.logo}>
        <HouseHeart size={44} color={BRAND} strokeWidth={2} />
      </View>
      <CareText weight="bold" style={styles.name}>
        CareNest
      </CareText>
      <CareText style={styles.tagline}>{t("splash.tagline")}</CareText>
      <View style={styles.dots}>
        {[0, 1, 2].map((index) => (
          <View key={index} style={[styles.dot, index === dot && styles.dotOn]} />
        ))}
      </View>
      <CareText style={styles.services}>{t("splash.services")}</CareText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BRAND, alignItems: "center", justifyContent: "center", overflow: "hidden", padding: 24 },
  ring: { position: "absolute", borderWidth: 1, borderColor: "rgba(255,255,255,0.08)" },
  logo: { width: 84, height: 84, borderRadius: 24, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  name: { fontSize: 34, color: "#FFFFFF", marginTop: 20, letterSpacing: -0.6 },
  tagline: { fontSize: 17, color: "rgba(255,255,255,0.85)", marginTop: 6, textAlign: "center" },
  dots: { flexDirection: "row", gap: 8, marginTop: 28 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.3)" },
  dotOn: { backgroundColor: "#FFFFFF" },
  services: { position: "absolute", bottom: 48, fontSize: 14, color: "rgba(255,255,255,0.7)", textAlign: "center" },
});
