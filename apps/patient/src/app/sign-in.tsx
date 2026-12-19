// Log in or sign up: one screen for everyone, so Home is reached only after a verified number.
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Path, Pattern, Rect, Stop } from "react-native-svg";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, Phone } from "@carenest/shared";
import { ApiError } from "@carenest/api-client";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, CareIcon, Checkbox, DemoChip, MAX_WIDTH, OfflineBanner } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";
import { isReal } from "@/lib/api-runtime";
import { useOnboarding } from "@/lib/onboarding";

const c = theme.colors;
const GAP = 10;
// Care scenes from the design's 3D artwork, in three staggered rows like a shop shelf.
const ROWS = [
  ["nurse-house", "stethoscope", "syringe", "heart-hands"],
  ["wheelchair", "clipboard", "dumbbell", "test-tubes"],
  ["bandage", "thermometer", "ambulance", "stethoscope"],
];
// One honeycomb tile: a pointy-top hexagon plus the edge that joins it to the row below.
const R = 22;
const W = Math.sqrt(3) * R;
const HEX = `M${W / 2} 0L${W} ${R / 2}L${W} ${1.5 * R}L${W / 2} ${2 * R}L0 ${1.5 * R}L0 ${R / 2}Z M${W / 2} ${2 * R}L${W / 2} ${3 * R}`;

function Scene({ icon, size }: { icon: string; size: number }) {
  return (
    <View style={[styles.card, { width: size, height: size * 0.8 }]}>
      <View style={styles.platform}>
        <View style={styles.cloth} />
      </View>
      <CareIcon name={icon} size={size * 0.66} tile={false} style={styles.art} />
    </View>
  );
}

export default function LoginScreen() {
  const { t } = useTranslation();
  const fonts = useCareFonts();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [phone, setPhone] = useState(useOnboarding.getState().phone);
  const whatsapp = useOnboarding((state) => state.whatsapp);
  const [error, setError] = useState("");
  const send = useApiMutation(endpoints.auth.sendOtp);
  const termsUrl = process.env.EXPO_PUBLIC_TERMS_URL;
  const privacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL;
  const card = Math.round(Math.min(width, MAX_WIDTH) / 3.05);

  async function sendCode() {
    setError("");
    if (!Phone.safeParse(`+91${phone}`).success) {
      setError(t("auth.invalidPhone"));
      return;
    }
    try {
      const sent = await send.mutateAsync({ input: { phone: `+91${phone}` } });
      useOnboarding.setState({ phone });
      router.push({ pathname: "/verify", params: { resendIn: String(sent.resendInSec) } });
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.code === "OFFLINE"
            ? t("common.offline")
            : cause.code === "OTP_RESEND_TOO_SOON"
              ? t("auth.wait", { seconds: cause.details?.retryAfterSec ?? 30 })
              : cause.message
          : t("common.error"),
      );
    }
  }

  const link = (label: string, url?: string) => (
    <CareText
      weight="semibold"
      style={styles.link}
      accessibilityRole={url ? "link" : undefined}
      onPress={url ? () => void Linking.openURL(url) : undefined}
    >
      {label}
    </CareText>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView style={styles.flex} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
          <View style={[styles.panel, { paddingTop: insets.top + 36 }]}>
            <Svg style={StyleSheet.absoluteFill}>
              <Defs>
                <Pattern id="honeycomb" width={W} height={3 * R} patternUnits="userSpaceOnUse">
                  <Path d={HEX} stroke="#FFFFFF" strokeOpacity={0.09} strokeWidth={1.5} fill="none" />
                </Pattern>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#honeycomb)" />
            </Svg>
            <CareText weight="bold" accessibilityRole="header" style={styles.name}>
              CareNest
            </CareText>
            <CareText weight="semibold" style={styles.tagline}>
              {t("login.tagline")}
            </CareText>
          </View>

          {/* Decorative, so hidden from screen readers. It clips to whatever height the phone has left. */}
          <View
            style={[styles.shelf, { minHeight: card * 0.8 + 20 }]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            <View style={styles.rows}>
              {ROWS.map((row, index) => (
                <View key={index} style={[styles.row, { marginLeft: -card * (index === 1 ? 0.3 : 0.82) }]}>
                  {row.map((icon, column) => (
                    <Scene key={column} icon={icon} size={card} />
                  ))}
                </View>
              ))}
            </View>
            <Svg style={styles.fade}>
              <Defs>
                <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.surface} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.surface} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#fade)" />
            </Svg>
          </View>

          <OfflineBanner />
          <View style={[styles.form, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
            <CareText weight="bold" accessibilityRole="header" style={styles.title}>
              {t("login.title")}
            </CareText>
            <View style={[styles.phone, !!error && { borderColor: c.error }]}>
              <CareText weight="semibold" style={styles.country}>
                +91
              </CareText>
              <TextInput
                testID="sign-in-phone"
                accessibilityLabel={t("auth.mobileNumber")}
                style={[styles.input, { fontFamily: fonts.regular }]}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                autoComplete="tel-national"
                maxLength={11}
                placeholder={t("login.placeholder")}
                placeholderTextColor={c.faint}
                value={phone.length > 5 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone}
                onChangeText={(value) => setPhone(value.replace(/\D/g, "").slice(0, 10))}
                onSubmitEditing={() => void sendCode()}
              />
            </View>
            {!!error && (
              <CareText accessibilityRole="alert" style={styles.error}>
                {error}
              </CareText>
            )}
            <Checkbox testID="sign-in-whatsapp" checked={whatsapp} onChange={(value) => useOnboarding.setState({ whatsapp: value })}>
              {t("login.whatsapp")}
            </Checkbox>
            <Btn
              testID="sign-in-submit"
              title={t("common.continue")}
              loading={send.isPending}
              disabled={phone.length !== 10}
              onPress={() => void sendCode()}
            />
            <CareText style={styles.terms}>
              {t("login.termsBefore")}
              {link(t("login.terms"), termsUrl)}
              {t("login.and")}
              {link(t("login.privacy"), privacyUrl)}
            </CareText>
            {!isReal("auth") && <DemoChip label={t("auth.simulated")} />}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: c.surface },
  scroll: { flexGrow: 1 },
  panel: {
    backgroundColor: c.primary,
    paddingBottom: 40,
    paddingHorizontal: 24,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: "hidden",
  },
  name: { fontSize: 44, lineHeight: 52, letterSpacing: -1, color: "#FFFFFF" },
  tagline: { fontSize: 17, lineHeight: 23, color: "#FFFFFF", textAlign: "center", marginTop: 6, maxWidth: 240 },
  shelf: { flex: 1, overflow: "hidden", marginTop: 16 },
  rows: { position: "absolute", top: 0, left: 0, right: 0, gap: GAP },
  row: { flexDirection: "row", gap: GAP },
  card: { borderRadius: 18, backgroundColor: c.tile, alignItems: "center", overflow: "hidden" },
  // A cream stand with a teal cloth, so each piece of artwork sits on a little "shelf".
  platform: {
    position: "absolute",
    bottom: 4,
    width: "80%",
    height: 40,
    borderRadius: 6,
    backgroundColor: "#F5EEE1",
    borderBottomWidth: 5,
    borderBottomColor: "#E3D7C3",
    // Tipped back so the flat slab reads as a stand seen from the front.
    transform: [{ perspective: 300 }, { rotateX: "55deg" }],
  },
  cloth: {
    position: "absolute",
    right: 12,
    top: 8,
    width: 18,
    height: 18,
    borderRadius: 2,
    backgroundColor: c.primary,
    transform: [{ rotate: "20deg" }],
  },
  art: { position: "absolute", bottom: 14 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: "45%" },
  form: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20, gap: 14 },
  title: { fontSize: 24, color: c.text, textAlign: "center" },
  phone: { flexDirection: "row", borderWidth: 1.5, borderColor: c.control, borderRadius: 14, backgroundColor: c.surface },
  country: { fontSize: 18, color: c.text, paddingLeft: 18, alignSelf: "center" },
  input: { flex: 1, minHeight: 56, fontSize: 18, paddingHorizontal: 14, color: c.text },
  error: { fontSize: 15, color: c.error },
  terms: { fontSize: 13, lineHeight: 19, color: c.muted, textAlign: "center" },
  link: { color: c.text, textDecorationLine: "underline" },
});
