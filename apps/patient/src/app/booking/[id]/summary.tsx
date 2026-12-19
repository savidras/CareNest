/** Visit summary (50). */
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Download, Flag, Star, Stethoscope } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, Group, HeaderBar, KeyValues, Loading, Note, Row, Screen } from "@/components/kit";
import { useVisitDates } from "@/components/people";
import { useApiQuery } from "@/lib/api-hooks";

const c = theme.colors;

export default function Summary() {
  const { t } = useTranslation();
  const router = useRouter();
  const dates = useVisitDates();
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useApiQuery(endpoints.bookings.summary, { id: String(id) });
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(false);
  const data = summary.data;

  return (
    <Screen header={<HeaderBar title={t("visit.summaryTitle")} />}>
      {summary.isLoading && <Loading />}
      {summary.isError && <Note tone="error">{t("common.error")}</Note>}
      {data && (
        <>
          <View style={styles.pro}>
            <Avatar name={data.professional.name} />
            <View>
              <CareText weight="bold" style={styles.proName}>
                {data.professional.name}
              </CareText>
              <CareText style={styles.muted}>
                {data.professional.role} · {data.professional.qualification}
              </CareText>
            </View>
          </View>
          <View style={styles.card}>
            <KeyValues
              rows={[
                [t("book.patient"), data.patientName],
                [t("visit.visitKey"), `${dates.short(data.visitStart)}, ${dates.time(data.visitStart)}–${dates.time(data.visitEnd)}`],
                [t("book.service"), data.serviceName],
                [t("visit.consent"), data.consentNote],
              ]}
            />
          </View>
          {data.readings.length > 0 && (
            <View style={styles.card}>
              <CareText weight="semibold" style={styles.cardTitle}>
                {t("visit.readings")}
              </CareText>
              {data.readings.map((reading, index) => (
                <View key={reading.label} style={[styles.reading, index > 0 && styles.divider]}>
                  <CareText style={styles.readingLabel}>{reading.label}</CareText>
                  <CareText weight="bold" style={styles.readingValue}>
                    {reading.value}
                    {reading.unit ? ` ${reading.unit}` : ""}
                  </CareText>
                </View>
              ))}
            </View>
          )}
          <View style={styles.card}>
            <CareText weight="semibold" style={styles.cardTitle}>
              {t("visit.notes", { role: data.professional.role })}
            </CareText>
            <CareText style={styles.muted}>{data.notes}</CareText>
          </View>
          {data.suggestion && (
            <Note icon={Stethoscope} title={data.suggestion.text}>
              {data.suggestion.disclaimer}
            </Note>
          )}
          <CareText style={styles.small}>{t("visit.sampleData")}</CareText>
          <Btn
            kind="outline"
            icon={Download}
            title={t("visit.download")}
            loading={downloading}
            onPress={async () => {
              setDownloading(true);
              setError(false);
              try {
                const { url } = await api.bookings.report({ id: String(id) });
                await Linking.openURL(url);
              } catch {
                setError(true);
              } finally {
                setDownloading(false);
              }
            }}
          />
          {error && <Note tone="error">{t("common.error")}</Note>}
          {data.suggestion?.serviceId && (
            <Btn
              kind="outline"
              title={t("visit.bookSuggested")}
              onPress={() => router.push({ pathname: "/service/[id]", params: { id: data.suggestion!.serviceId! } })}
            />
          )}
          <Group>
            <Row
              first
              testID="summary-rate"
              title={t("visit.rate")}
              subtitle={t("visit.rateHint")}
              left={<Star size={24} color={c.warning} strokeWidth={1.8} />}
              onPress={() => router.push({ pathname: "/booking/[id]/rate", params: { id: String(id) } })}
            />
            <Row
              title={t("visit.report")}
              subtitle={t("visit.reportHint")}
              left={<Flag size={24} color={c.error} strokeWidth={1.8} />}
              onPress={() => router.push({ pathname: "/report", params: { booking: String(id) } })}
            />
          </Group>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pro: { flexDirection: "row", alignItems: "center", gap: 14 },
  proName: { fontSize: 17, color: c.text },
  muted: { fontSize: 15.5, lineHeight: 23, color: c.muted },
  small: { fontSize: 13.5, color: c.muted },
  card: { gap: 6, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  cardTitle: { fontSize: 17, color: c.text, marginBottom: 4 },
  reading: { flexDirection: "row", justifyContent: "space-between", gap: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  readingLabel: { flex: 1, fontSize: 15.5, color: c.text },
  readingValue: { fontSize: 15.5, color: c.text },
});
