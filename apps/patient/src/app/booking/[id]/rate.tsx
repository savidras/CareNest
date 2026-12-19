/** Rate visit (51). */
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Check, Flag, Star } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type RatingInput } from "@carenest/shared";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, Footer, HeaderBar, Note, Pill, Screen, Title } from "@/components/kit";
import { useApiMutation, useBooking } from "@/lib/api-hooks";

const c = theme.colors;
const TAGS: RatingInput["tags"] = ["on_time", "explained_clearly", "respectful", "gentle_care", "clean_hygienic"];

export default function Rate() {
  const { t } = useTranslation();
  const router = useRouter();
  const fonts = useCareFonts();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useBooking(String(id));
  const rate = useApiMutation(endpoints.bookings.rate);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<RatingInput["tags"]>([]);
  const [comment, setComment] = useState("");
  const name = booking.data?.professional?.name.split(" ")[0] ?? "";

  return (
    <Screen
      header={<HeaderBar title={t("visit.rateTitle")} />}
      footer={
        <Footer>
          <Btn
            testID="rate-send"
            title={t("visit.sendRating")}
            disabled={!stars}
            loading={rate.isPending}
            onPress={() =>
              rate.mutate(
                { input: { id: String(id), body: { stars, tags, comment: comment.trim() || undefined } } },
                { onSuccess: () => router.back() },
              )
            }
          />
        </Footer>
      }
    >
      <Title>{t("visit.howWas", { name })}</Title>
      <View style={styles.stars} accessibilityRole="adjustable" accessibilityValue={{ min: 0, max: 5, now: stars }}>
        {[1, 2, 3, 4, 5].map((value) => (
          <Pressable
            key={value}
            testID={`star-${value}`}
            accessibilityRole="button"
            accessibilityLabel={t("visit.stars", { count: value })}
            accessibilityState={{ selected: value <= stars }}
            hitSlop={4}
            onPress={() => setStars(value)}
            style={styles.star}
          >
            <Star size={38} color={c.warning} fill={value <= stars ? c.warning : "transparent"} strokeWidth={1.6} />
          </Pressable>
        ))}
      </View>
      {stars > 0 && (
        <CareText weight="semibold" style={styles.starLabel}>
          {t(`visit.starLabels.${stars}`)}
        </CareText>
      )}
      <CareText weight="semibold" style={styles.label}>
        {t("visit.wentWell")}
      </CareText>
      <View style={styles.pills}>
        {TAGS.map((tag) => {
          const on = tags.includes(tag);
          return (
            <Pill
              key={tag}
              icon={on ? Check : undefined}
              label={t(`visit.tags.${tag}`)}
              selected={on}
              onPress={() => setTags(on ? tags.filter((value) => value !== tag) : [...tags, tag])}
            />
          );
        })}
      </View>
      <CareText weight="semibold" style={styles.label}>
        {t("visit.anythingElse")} <CareText style={styles.optional}>({t("common.optional")})</CareText>
      </CareText>
      <TextInput
        accessibilityLabel={t("visit.anythingElse")}
        multiline
        maxLength={1000}
        value={comment}
        onChangeText={setComment}
        style={[styles.input, { fontFamily: fonts.regular }]}
      />
      <CareText style={styles.small}>{t("visit.ratingPrivate")}</CareText>
      <Note tone="error" icon={Flag}>
        <CareText style={styles.body}>
          {t("visit.wrongBefore")}
          <CareText
            weight="semibold"
            accessibilityRole="link"
            onPress={() => router.push({ pathname: "/report", params: { booking: String(id) } })}
            style={styles.reportLink}
          >
            {t("visit.report")}
          </CareText>
          {t("visit.wrongAfter")}
        </CareText>
      </Note>
      {rate.isError && <Note tone="error">{t("common.error")}</Note>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: "row", justifyContent: "center", gap: 8 },
  star: { padding: 4 },
  starLabel: { fontSize: 17, color: c.text, textAlign: "center" },
  label: { fontSize: 16, color: c.text },
  optional: { fontSize: 14, color: c.muted },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  input: {
    minHeight: 96,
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
  small: { fontSize: 14, lineHeight: 20, color: c.muted, marginTop: -8 },
  body: { fontSize: 15.5, lineHeight: 23, color: c.text },
  reportLink: { color: c.error, textDecorationLine: "underline" },
});
