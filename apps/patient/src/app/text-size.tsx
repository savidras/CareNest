/** Text size (61). */
import { StyleSheet, View } from "react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type Preferences } from "@carenest/shared";
import { CareText, useTextSize } from "@/components/care-text";
import { Group, HeaderBar, Radio, Screen } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";

const c = theme.colors;
const SIZES: Preferences["textSize"][] = ["default", "large", "larger"];

export default function TextSize() {
  const { t } = useTranslation();
  const size = useTextSize((state) => state.size);
  const save = useApiMutation(endpoints.me.preferences);
  return (
    <Screen header={<HeaderBar title={t("profile.textSize")} />}>
      <Group style={styles.group}>
        {SIZES.map((value) => (
          <Radio
            key={value}
            testID={`text-size-${value}`}
            selected={size === value}
            label={t(`profile.sizes.${value}`)}
            onPress={() => {
              useTextSize.setState({ size: value });
              save.mutate({ input: { textSize: value } });
            }}
          />
        ))}
      </Group>
      <View style={styles.card}>
        <CareText weight="bold" style={styles.title}>
          {t("profile.preview")}
        </CareText>
        <CareText style={styles.body}>{t("profile.previewText")}</CareText>
      </View>
      <CareText style={styles.small}>{t("profile.followsPhone")}</CareText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { paddingHorizontal: 14 },
  card: { gap: 4, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  title: { fontSize: 17, color: c.text },
  body: { fontSize: 16, lineHeight: 24, color: c.text },
  small: { fontSize: 14, color: c.muted, marginTop: -6 },
});
