/** Report a safety concern (52) and concern received (53). */
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CircleCheck, Lock, X } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { ApiError } from "@carenest/api-client";
import { ConcernInput, endpoints } from "@carenest/shared";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, EmergencyBar, Footer, HeaderBar, IconCircle, Note, Radio, Screen, Title } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";
import { useNow } from "@/components/people";

const c = theme.colors;
type Topic = ConcernInput["topic"];
const TOPICS: Topic[] = ["quality_of_care", "behaviour", "medicines_procedure", "privacy", "other"];
const formatPhone = (phone: string) => phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

export default function Report() {
  const { t } = useTranslation();
  const router = useRouter();
  const fonts = useCareFonts();
  const { booking } = useLocalSearchParams<{ booking?: string }>();
  const report = useApiMutation(endpoints.safetyConcerns.create);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = { bookingId: booking || undefined, topic: topic ?? undefined, description: description.trim() };
  const valid = ConcernInput.safeParse(input).success;
  const done = report.data;
  const now = useNow();

  if (done) {
    const hours = Math.max(1, Math.round((Date.parse(done.callbackBy) - now) / 3600000));
    return (
      <Screen
        header={<HeaderBar close={X} onBack={() => router.back()} />}
        footer={
          <Footer>
            <Btn testID="report-done" title={t("common.done")} onPress={() => router.back()} />
          </Footer>
        }
      >
        <IconCircle icon={CircleCheck} tone="success" size={64} />
        <Title>{t("report.receivedTitle")}</Title>
        <CareText style={styles.body}>
          {t("report.referenceBefore")}
          <CareText weight="bold">{done.reference}</CareText>
          {t("report.referenceAfter", { phone: formatPhone(done.callbackPhone), count: hours })}
        </CareText>
        <Note icon={Lock}>{t("report.anonymous")}</Note>
      </Screen>
    );
  }

  return (
    <Screen
      header={<HeaderBar title={t("visit.report")} />}
      footer={
        <Footer>
          <Btn
            testID="report-send"
            title={t("report.send")}
            disabled={!valid}
            loading={report.isPending}
            onPress={() => {
              const parsed = ConcernInput.safeParse(input);
              if (!parsed.success) return;
              setError(null);
              report.mutate(
                { input: parsed.data },
                { onError: (cause) => setError(cause instanceof ApiError ? cause.message : t("common.error")) },
              );
            }}
          />
        </Footer>
      }
    >
      <EmergencyBar />
      <CareText style={styles.muted}>
        {t("report.lead")}
        {booking ? ` ${t("report.visit", { id: booking })}` : ""}
      </CareText>
      <CareText weight="semibold" style={styles.label}>
        {t("report.about")}
      </CareText>
      <View accessibilityRole="radiogroup">
        {TOPICS.map((value) => (
          <Radio key={value} testID={`topic-${value}`} selected={topic === value} label={t(`report.topics.${value}`)} onPress={() => setTopic(value)} />
        ))}
      </View>
      <CareText weight="semibold" style={styles.label}>
        {t("report.what")}
      </CareText>
      <TextInput
        testID="report-description"
        accessibilityLabel={t("report.what")}
        multiline
        maxLength={2000}
        value={description}
        onChangeText={setDescription}
        style={[styles.input, { fontFamily: fonts.regular }]}
      />
      {description.trim().length > 0 && description.trim().length < 10 && (
        <CareText style={styles.small}>{t("report.minLength")}</CareText>
      )}
      {!!error && <Note tone="error">{error}</Note>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 24, color: c.text },
  muted: { fontSize: 15.5, lineHeight: 23, color: c.muted },
  small: { fontSize: 14, color: c.muted, marginTop: -8 },
  label: { fontSize: 16, color: c.text },
  input: {
    minHeight: 110,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: c.control,
    backgroundColor: c.surface,
    padding: 14,
    fontSize: 16,
    lineHeight: 23,
    color: c.text,
    textAlignVertical: "top",
  },
});
