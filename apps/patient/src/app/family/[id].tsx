/** Patient profile (58): health details, booking permission. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Lock, Pencil } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type PatientDetail } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, Field, HeaderBar, KeyValues, Loading, Note, Screen, Sheet } from "@/components/kit";
import { usePatientLabels } from "@/components/people";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";

const c = theme.colors;
const formatPhone = (phone: string) => phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

export default function PatientProfile() {
  const { t } = useTranslation();
  const labels = usePatientLabels();
  const { id } = useLocalSearchParams<{ id: string }>();
  const patient = useApiQuery(endpoints.family.get, { id: String(id) });
  const withdraw = useApiMutation(endpoints.family.withdrawPermission);
  const [editing, setEditing] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const data = patient.data;
  const none = t("book.noneRecorded");
  const first = data?.fullName.split(" ")[0] ?? "";

  return (
    <Screen header={<HeaderBar title={data?.fullName ?? ""} />}>
      {patient.isLoading && <Loading />}
      {patient.isError && <Note tone="error">{t("common.error")}</Note>}
      {data && (
        <>
          <View style={styles.head}>
            <Avatar name={data.fullName} size={72} />
            <View style={styles.flex}>
              <CareText weight="bold" accessibilityRole="header" style={styles.name}>
                {data.fullName}
              </CareText>
              <CareText style={styles.muted}>{labels.summary(data)}</CareText>
            </View>
          </View>

          <View style={styles.card}>
            <CareText weight="semibold" style={styles.cardTitle}>
              {t("patient.health")}
            </CareText>
            <KeyValues
              rows={[
                [t("patient.conditions"), data.conditions ?? none],
                [t("book.allergies"), data.allergies ?? none],
                [t("patient.medicines"), data.medicines ?? none],
                [
                  t("patient.emergencyContact"),
                  data.emergencyContact ? `${data.emergencyContact.name}, ${formatPhone(data.emergencyContact.phone)}` : none,
                ],
              ]}
            />
            <Btn testID="patient-edit" kind="link" icon={Pencil} title={t("patient.edit")} onPress={() => setEditing(true)} style={styles.link} />
          </View>

          {data.relation !== "self" && (
            <View style={styles.card}>
              <CareText weight="semibold" style={styles.cardTitle}>
                {t("patient.permissionTitle")}
              </CareText>
              {data.permissionActive && data.permissionSince ? (
                <>
                  <CareText style={styles.muted}>
                    {t("patient.permissionBody", { name: first, date: labels.date(data.permissionSince) })}
                  </CareText>
                  <Btn kind="dangerLink" title={t("patient.withdraw")} onPress={() => setConfirmWithdraw(true)} style={styles.link} />
                </>
              ) : (
                <CareText style={styles.muted}>{t("patient.permissionWithdrawn", { name: first })}</CareText>
              )}
            </View>
          )}

          <Note icon={Lock}>{data.visibilityNote}</Note>

          <EditSheet patient={data} visible={editing} onClose={() => setEditing(false)} />
          <Sheet visible={confirmWithdraw} onClose={() => setConfirmWithdraw(false)} title={t("patient.withdrawTitle", { name: first })}>
            <CareText style={styles.muted}>{t("patient.withdrawBody", { name: first })}</CareText>
            <Btn title={t("patient.keepPermission")} onPress={() => setConfirmWithdraw(false)} />
            <Btn
              kind="danger"
              title={t("patient.withdraw")}
              loading={withdraw.isPending}
              onPress={() => withdraw.mutate({ input: { id: data.id } }, { onSuccess: () => setConfirmWithdraw(false) })}
            />
          </Sheet>
        </>
      )}
    </Screen>
  );
}

function EditSheet({ patient, visible, onClose }: { patient: PatientDetail; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const update = useApiMutation(endpoints.family.updateHealth);
  const [conditions, setConditions] = useState(patient.conditions ?? "");
  const [allergies, setAllergies] = useState(patient.allergies ?? "");
  const [medicines, setMedicines] = useState(patient.medicines ?? "");
  return (
    <Sheet visible={visible} onClose={onClose} title={t("patient.health")}>
      <Field label={t("patient.conditions")} value={conditions} onChangeText={setConditions} multiline />
      <Field label={t("book.allergies")} value={allergies} onChangeText={setAllergies} multiline />
      <Field label={t("patient.medicines")} value={medicines} onChangeText={setMedicines} multiline />
      {update.isError && <Note tone="error">{t("common.error")}</Note>}
      <Btn
        testID="patient-save"
        title={t("common.save")}
        loading={update.isPending}
        onPress={() =>
          update.mutate(
            { input: { id: patient.id, body: { conditions: conditions.trim(), allergies: allergies.trim(), medicines: medicines.trim() } } },
            { onSuccess: onClose },
          )
        }
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 16 },
  name: { fontSize: 20, color: c.text },
  muted: { fontSize: 15.5, lineHeight: 23, color: c.muted },
  card: { gap: 10, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  cardTitle: { fontSize: 17, color: c.text },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
