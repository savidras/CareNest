/** Step 1 — who is the visit for? (28) */
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ShieldCheck, UserRoundPlus } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import type { Patient } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, Footer, HeaderBar, IconCircle, Loading, Note, Row, Screen } from "@/components/kit";
import { useFamily } from "@/lib/api-hooks";
import { useBookingDraft } from "@/lib/booking";
import { useCart } from "@/lib/cart";
import { usePatientLabels } from "@/components/people";

const c = theme.colors;

export default function ChoosePatient() {
  const { t } = useTranslation();
  const router = useRouter();
  const family = useFamily();
  const lines = useCart((state) => state.lines);
  const draft = useBookingDraft();
  const labels = usePatientLabels();

  const choose = (patient: Patient) =>
    draft.set(
      patient.id === draft.patientId
        ? {}
        : { patientId: patient.id, redFlags: null, allergiesConfirmed: false, medicinesConfirmed: false },
    );

  return (
    <Screen
      header={<HeaderBar title={t("book.whoTitle")} step={t("book.step", { step: 1, total: 5 })} />}
      footer={
        <Footer>
          <Btn
            testID="book-patient-continue"
            title={t("common.continue")}
            disabled={!family.data?.some((patient) => patient.id === draft.patientId && patient.permissionActive)}
            onPress={() => router.push("/book/health")}
          />
        </Footer>
      }
    >
      <CareText style={styles.services}>{lines.map((line) => line.name).join(", ")}</CareText>
      {family.isLoading && <Loading />}
      {family.isError && <Note tone="error">{t("common.error")}</Note>}
      <View accessibilityRole="radiogroup" style={styles.list}>
        {family.data?.map((patient) => {
          const selected = patient.id === draft.patientId;
          return (
            <Pressable
              key={patient.id}
              testID={`patient-${patient.id}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: !patient.permissionActive }}
              disabled={!patient.permissionActive}
              onPress={() => choose(patient)}
              style={[styles.card, selected && styles.cardOn, !patient.permissionActive && styles.cardOff]}
            >
              <Avatar name={patient.fullName} />
              <View style={styles.flex}>
                <CareText weight="bold" style={styles.name}>
                  {patient.fullName}
                </CareText>
                <CareText style={styles.meta}>{labels.summary(patient)}</CareText>
                {patient.relation === "self" ? (
                  <CareText style={styles.small}>{t("book.ownProfile")}</CareText>
                ) : patient.permissionActive && patient.permissionSince ? (
                  <View style={styles.permission}>
                    <ShieldCheck size={15} color={c.muted} />
                    <CareText style={[styles.small, styles.flex]}>
                      {t("book.permissionSince", { date: labels.date(patient.permissionSince) })}
                    </CareText>
                  </View>
                ) : (
                  <CareText style={[styles.small, { color: c.error }]}>{t("book.permissionMissing")}</CareText>
                )}
              </View>
              <View style={[styles.radio, selected && styles.radioOn]}>{selected && <View style={styles.radioDot} />}</View>
            </Pressable>
          );
        })}
      </View>
      <Row
        first
        testID="book-add-member"
        title={t("family.addTitle")}
        subtitle={t("book.addMemberHint")}
        left={<IconCircle icon={UserRoundPlus} size={48} />}
        onPress={() => router.push({ pathname: "/family/new", params: { from: "booking" } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  services: { fontSize: 15.5, color: c.muted },
  list: { gap: 10 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  cardOn: { borderColor: c.primary, borderWidth: 2, backgroundColor: c.selected, padding: 15 },
  cardOff: { opacity: 0.6 },
  name: { fontSize: 17, color: c.text },
  meta: { fontSize: 15.5, lineHeight: 22, color: c.muted },
  small: { fontSize: 13.5, lineHeight: 19, color: c.muted },
  permission: { flexDirection: "row", gap: 5, alignItems: "flex-start", marginTop: 2 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: c.primary },
  radioDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: c.primary },
});
