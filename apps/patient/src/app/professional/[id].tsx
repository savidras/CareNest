/** Nurse profile and checks (42). */
import { Linking, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { CircleCheck, Phone } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, HeaderBar, Loading, Note, Screen } from "@/components/kit";
import { usePatientLabels } from "@/components/people";
import { useApiQuery } from "@/lib/api-hooks";

const c = theme.colors;

export default function Professional() {
  const { t } = useTranslation();
  const labels = usePatientLabels();
  const { id, booking: bookingId } = useLocalSearchParams<{ id: string; booking?: string }>();
  const profile = useApiQuery(endpoints.professionals.get, { id: String(id) });
  const booking = useApiQuery(endpoints.bookings.get, { id: String(bookingId ?? "") }, { enabled: !!bookingId });
  const data = profile.data;
  const first = data?.name.split(" ")[0] ?? "";
  const canCall = !!bookingId && !!booking.data?.actions.canCall;

  return (
    <Screen header={<HeaderBar title={t("visit.yourProfessional")} />}>
      {profile.isLoading && <Loading />}
      {profile.isError && <Note tone="error">{t("common.error")}</Note>}
      {data && (
        <>
          <View style={styles.head}>
            <Avatar name={data.name} size={100} />
            <CareText weight="bold" accessibilityRole="header" style={styles.name}>
              {data.name}
            </CareText>
            <CareText style={styles.meta}>
              {t("visit.profileLine", {
                role: data.role,
                qualification: data.qualification,
                count: data.yearsExperience,
                languages: data.languages.join(", "),
              })}
            </CareText>
          </View>
          <View style={styles.card}>
            <CareText weight="semibold" style={styles.cardTitle}>
              {t("visit.checksTitle")}
            </CareText>
            {data.checks.map((check) => (
              <View key={check.label} style={styles.check}>
                <CircleCheck size={19} color={c.success} strokeWidth={1.9} style={styles.checkIcon} />
                <CareText style={styles.checkText}>
                  {check.label}: {check.detail}
                  {check.checkedOn ? `, ${t("visit.checkedOn", { date: labels.date(check.checkedOn) })}` : ""}
                </CareText>
              </View>
            ))}
          </View>
          {canCall && (
            <Btn
              kind="outline"
              icon={Phone}
              title={t("visit.callName", { name: first })}
              onPress={async () => {
                const { dialNumber } = await api.bookings.call({ id: String(bookingId), body: { target: "professional" } });
                await Linking.openURL(`tel:${dialNumber}`);
              }}
            />
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: "center", gap: 6 },
  name: { fontSize: 24, lineHeight: 31, color: c.text, marginTop: 8 },
  meta: { fontSize: 15.5, lineHeight: 22, color: c.muted, textAlign: "center" },
  card: { gap: 10, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  cardTitle: { fontSize: 17, color: c.text },
  check: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  checkIcon: { marginTop: 2 },
  checkText: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
});
