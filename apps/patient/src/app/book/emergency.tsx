/** Emergency stop (32): a red-flag answer ends the booking and points to 112. */
import { useEffect } from "react";
import { Linking, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Headset, Phone, PhoneCall } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { Btn, MAX_WIDTH, Note, OfflineBanner } from "@/components/kit";
import { useBookingDraft } from "@/lib/booking";
import { useCareTeam } from "@/lib/support";

const c = theme.colors;

export default function EmergencyStop() {
  const { t } = useTranslation();
  const router = useRouter();
  const careTeam = useCareTeam();
  const draft = useBookingDraft();
  // Going back means answering the red-flag question again; it is never kept as "yes".
  useEffect(() => draft.set({ redFlags: null }), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right", "bottom"]}>
      <StatusBar style="light" />
      <OfflineBanner />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          <View style={styles.inner}>
            <View style={styles.heroIcon}>
              <PhoneCall size={30} color="#FFFFFF" strokeWidth={1.8} />
            </View>
            <CareText weight="bold" accessibilityRole="header" style={styles.title}>
              {t("book.stopTitle")}
            </CareText>
            <CareText style={styles.heroBody}>{t("book.stopBody")}</CareText>
          </View>
        </View>
        <View style={[styles.inner, styles.actions]}>
          <Btn
            testID="emergency-call"
            kind="danger"
            icon={Phone}
            title={t("welcome.call")}
            accessibilityLabel={t("welcome.callEmergency")}
            onPress={() => void Linking.openURL("tel:112")}
          />
          <CareText style={styles.hint}>{t("book.dialHint")}</CareText>
          <Note>{t("book.stopped")}</Note>
          <Btn kind="outline" icon={Headset} title={t("book.callCareTeam")} disabled={!careTeam.support} onPress={careTeam.call} />
          <Btn kind="link" title={t("book.backHome")} onPress={() => {
              draft.reset();
              router.replace("/home");
            }} style={styles.link} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.error },
  scroll: { flexGrow: 1, backgroundColor: c.background },
  inner: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20 },
  hero: { backgroundColor: c.error, paddingTop: 28, paddingBottom: 28 },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  title: { fontSize: 28, lineHeight: 35, color: "#FFFFFF" },
  heroBody: { fontSize: 17, lineHeight: 26, color: "#FFFFFF", marginTop: 10 },
  actions: { gap: 10, paddingTop: 20, paddingBottom: 32 },
  hint: { fontSize: 13.5, color: c.muted, textAlign: "center", marginTop: -4 },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
