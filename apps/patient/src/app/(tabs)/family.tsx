/** Family (57). */
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, ShieldCheck, UserRoundPlus, Users } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, CareIcon, Group, HeaderBar, Loading, Note, Screen } from "@/components/kit";
import { usePatientLabels } from "@/components/people";
import { SignedOut } from "@/components/signed-out";
import { useFamily } from "@/lib/api-hooks";
import { useSession } from "@/lib/api-runtime";

const c = theme.colors;

export default function Family() {
  const { t } = useTranslation();
  const router = useRouter();
  const signedIn = useSession((state) => !!state.session);
  const family = useFamily();
  const labels = usePatientLabels();

  return (
    <Screen header={<HeaderBar back={false} title={t("tabs.family")} />}>
      {!signedIn ? (
        <SignedOut icon={Users} title={t("family.signedOutTitle")} body={t("family.intro")} />
      ) : (
        <>
          <View style={styles.intro}>
            <CareIcon name="heart-hands" size={64} style={styles.introIcon} />
            <CareText style={styles.introText}>{t("family.intro")}</CareText>
          </View>
          {family.isLoading && <Loading />}
          {family.isError && <Note tone="error">{t("common.error")}</Note>}
          {family.data && (
            <Group>
              {family.data.map((patient, index) => (
                <Pressable
                  key={patient.id}
                  testID={`family-${patient.id}`}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/family/[id]", params: { id: patient.id } })}
                  style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
                >
                  <Avatar name={patient.fullName} size={48} />
                  <View style={styles.flex}>
                    <CareText weight="semibold" style={styles.name}>
                      {patient.fullName}
                    </CareText>
                    <CareText style={styles.meta}>{labels.summary(patient)}</CareText>
                    {patient.relation === "self" ? (
                      <CareText style={styles.small}>{t("family.yourProfile")}</CareText>
                    ) : patient.permissionActive && patient.permissionSince ? (
                      <View style={styles.permission}>
                        <ShieldCheck size={15} color={c.muted} />
                        <CareText style={[styles.small, styles.flex]}>
                          {t("family.permissionOnFile", { date: labels.date(patient.permissionSince) })}
                        </CareText>
                      </View>
                    ) : (
                      <CareText style={[styles.small, { color: c.error }]}>{t("family.permissionWithdrawn")}</CareText>
                    )}
                  </View>
                  <ChevronRight size={22} color={c.text} />
                </Pressable>
              ))}
            </Group>
          )}
          <Btn testID="family-add" kind="outline" icon={UserRoundPlus} title={t("family.addTitle")} onPress={() => router.push("/family/new")} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  intro: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8DFD2",
    backgroundColor: c.warm,
  },
  introIcon: { backgroundColor: c.surface },
  introText: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
  row: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  pressed: { backgroundColor: "#F2F5F6" },
  name: { fontSize: 16.5, lineHeight: 23, color: c.text },
  meta: { fontSize: 14.5, lineHeight: 20, color: c.muted },
  small: { fontSize: 13.5, lineHeight: 19, color: c.muted },
  permission: { flexDirection: "row", gap: 5, alignItems: "flex-start" },
});
