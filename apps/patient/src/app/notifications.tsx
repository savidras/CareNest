// Onboarding: ask for notifications once, after the location step; new users then give their basic info.
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { BellRing, Zap } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import {
  Btn,
  CareIcon,
  Footer,
  IconCircle,
  Lead,
  Screen,
  Title,
} from "@/components/kit";
import { askNotifications } from "@/lib/native";
import { HOME_ROUTE, useOnboarding } from "@/lib/onboarding";

const c = theme.colors;
const MINT = "#BFE3D6";

/** A gold coin drawn with two circles and a ₹, since the 3D artwork set has no coin. */
function Coin() {
  return (
    <View style={styles.coin}>
      <View style={styles.coinFace}>
        <CareText weight="bold" style={styles.coinText}>
          ₹
        </CareText>
      </View>
    </View>
  );
}

function Tree({ style, size }: { style: object; size: number }) {
  return (
    <View style={[styles.tree, style]}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: MINT,
        }}
      />
      <View style={styles.trunk} />
    </View>
  );
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const goHome = () => {
    const { isNewUser } = useOnboarding.getState();
    useOnboarding.setState({ welcome: false });
    router.replace(isNewUser ? "/create-account" : HOME_ROUTE);
  };
  const samples: [ReactNode, string][] = [
    [
      <CareIcon key="nurse" name="nurse-cap" size={30} tile={false} />,
      t("notify.sampleBooked"),
    ],
    [
      <Zap key="zap" size={20} color={c.primary} strokeWidth={2} />,
      t("notify.sampleOnTheWay"),
    ],
    [<Coin key="coin" />, t("notify.sampleMoney")],
  ];

  return (
    <Screen
      footer={
        <Footer>
          <Btn
            testID="notify-enable"
            title={t("notify.enable")}
            loading={asking}
            onPress={async () => {
              setAsking(true);
              await askNotifications();
              goHome();
            }}
          />
          <Btn
            testID="notify-later"
            kind="link"
            title={t("notify.later")}
            onPress={goHome}
            style={styles.later}
          />
        </Footer>
      }
    >
      <IconCircle icon={BellRing} size={56} />
      <Title>{t("notify.title")}</Title>
      <Lead>{t("notify.body")}</Lead>

      {/* Sample alerts in front of a phone on a little mint landscape. */}
      <View style={styles.middle}>
        <View
          style={styles.scene}
          accessible
          accessibilityLabel={samples.map(([, text]) => text).join(". ")}
        >
          <View style={styles.ground} />
          <View style={[styles.pillar, { left: 14 }]} />
          <View style={[styles.pillar, { left: 28 }]} />
          <Tree size={52} style={{ left: 18, top: 210 }} />
          <Tree size={40} style={{ right: 26, top: 238 }} />
          <View style={[styles.bush, { left: -14, top: 200 }]} />
          <View style={[styles.bush, { right: -14, top: 140 }]} />
          <View style={styles.phone}>
            <View style={styles.notch}>
              <View style={styles.speaker} />
            </View>
          </View>
          <View style={styles.cards}>
            {samples.map(([icon, text]) => (
              <View key={text} style={styles.card}>
                <View style={styles.tile}>{icon}</View>
                <CareText weight="semibold" style={styles.cardText}>
                  {text}
                </CareText>
              </View>
            ))}
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  later: { alignSelf: "center" },
  middle: { flex: 1, justifyContent: "center" },
  scene: {
    height: 330,
    marginTop: 8,
    marginHorizontal: -20,
    overflow: "hidden",
  },
  ground: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 120,
    height: 110,
    backgroundColor: "#F0F5F3",
  },
  pillar: {
    position: "absolute",
    top: 140,
    width: 7,
    height: 50,
    borderRadius: 3,
    backgroundColor: "#DDE6E3",
  },
  tree: { position: "absolute", alignItems: "center" },
  trunk: { width: 3, height: 26, backgroundColor: MINT },
  bush: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: MINT,
  },
  phone: {
    position: "absolute",
    alignSelf: "center",
    top: 0,
    width: 190,
    height: 315,
    borderRadius: 30,
    borderWidth: 8,
    borderColor: "#DCEBE6",
    backgroundColor: "#F3F8F6",
    alignItems: "center",
  },
  notch: {
    width: 70,
    height: 16,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    backgroundColor: "#DCEBE6",
    alignItems: "center",
    justifyContent: "center",
  },
  speaker: {
    width: 26,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  cards: {
    position: "absolute",
    top: 55,
    alignSelf: "center",
    width: "82%",
    maxWidth: 320,
    gap: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 9,
    borderRadius: 12,
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  tile: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: c.selected,
    alignItems: "center",
    justifyContent: "center",
  },
  cardText: { flex: 1, fontSize: 14, lineHeight: 19, color: c.text },
  coin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#D9A72B",
    alignItems: "center",
    justifyContent: "center",
  },
  coinFace: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#F2C94C",
    borderWidth: 1,
    borderColor: "#E0B23A",
    alignItems: "center",
    justifyContent: "center",
  },
  coinText: { fontSize: 12, lineHeight: 15, color: "#9A6B12" },
});
