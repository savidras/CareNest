import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import type { IconType } from "./kit";
import { Btn, IconCircle } from "./kit";
import { CareText } from "./care-text";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";

/** Tabs that need an account show this instead of an error when signed out. */
export function SignedOut({ icon, title, body }: { icon: IconType; title: string; body: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <IconCircle icon={icon} size={52} />
      <CareText weight="bold" style={styles.title}>
        {title}
      </CareText>
      <CareText style={styles.body}>{body}</CareText>
      <Btn title={t("tabs.signIn")} onPress={() => router.push("/sign-in")} style={styles.btn} />
    </View>
  );
}

export function Empty({ icon, title, body, action, onAction }: { icon: IconType; title: string; body: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.wrap}>
      <IconCircle icon={icon} size={52} />
      <CareText weight="bold" style={styles.title}>
        {title}
      </CareText>
      <CareText style={styles.body}>{body}</CareText>
      {action && onAction && <Btn kind="outline" title={action} onPress={onAction} style={styles.btn} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", gap: 6, paddingTop: 36 },
  title: { fontSize: 17.5, lineHeight: 24, color: theme.colors.text, textAlign: "center", marginTop: 10 },
  body: { fontSize: 15.5, lineHeight: 22, color: theme.colors.muted, textAlign: "center" },
  btn: { alignSelf: "stretch", marginTop: 14 },
});
