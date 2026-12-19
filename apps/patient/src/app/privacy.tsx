/** Privacy and consent (60). */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { CircleCheck, Download, ShieldCheck, Trash2 } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type Consent } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Group, HeaderBar, KeyValues, Loading, Note, Row, Screen, Sheet } from "@/components/kit";
import { usePatientLabels, useVisitDates } from "@/components/people";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";
import { saveSession } from "@/lib/api-runtime";

const c = theme.colors;

export default function Privacy() {
  const { t } = useTranslation();
  const router = useRouter();
  const labels = usePatientLabels();
  const dates = useVisitDates();
  const consents = useApiQuery(endpoints.me.consents, undefined);
  const exportData = useApiMutation(endpoints.me.exportData);
  const remove = useApiMutation(endpoints.me.deleteAccount);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const data = consents.data;
  const find = (type: Consent["type"]) => data?.consents.find((value) => value.type === type);
  const day = (iso: string) => labels.date(iso.slice(0, 10));
  const onOff = (type: Consent["type"]) => (find(type)?.granted ? t("privacy.on") : t("privacy.off"));

  return (
    <Screen header={<HeaderBar title={t("profile.privacy")} />}>
      {consents.isLoading && <Loading />}
      {consents.isError && <Note tone="error">{t("common.error")}</Note>}
      {data && (
        <>
          <View style={styles.card}>
            <CareText weight="semibold" style={styles.title}>
              {t("privacy.agreed")}
            </CareText>
            <KeyValues
              rows={[
                [t("auth.termsOfService"), find("terms") ? day(find("terms")!.at) : "—"],
                [t("auth.privacyNotice"), find("privacy_notice") ? t("privacy.readOn", { date: day(find("privacy_notice")!.at) }) : "—"],
                [t("privacy.whatsapp"), onOff("whatsapp_updates")],
                [t("privacy.offers"), onOff("tips_offers")],
              ]}
            />
          </View>
          {data.familyPermissions.length > 0 && (
            <View style={styles.card}>
              <CareText weight="semibold" style={styles.title}>
                {t("privacy.family")}
              </CareText>
              {data.familyPermissions.map((permission) => (
                <View key={permission.patientId} style={styles.permission}>
                  <ShieldCheck size={18} color={c.success} />
                  <CareText style={styles.body}>
                    {t("privacy.since", { name: permission.name, date: labels.date(permission.since) })}
                  </CareText>
                </View>
              ))}
            </View>
          )}
          <Group>
            <Row
              first
              title={t("privacy.copy")}
              left={<Download size={24} color={c.primary} strokeWidth={1.8} />}
              chevron={false}
              onPress={() => exportData.mutate({ input: undefined })}
            />
            <Row
              danger
              title={t("privacy.delete")}
              left={<Trash2 size={24} color={c.error} strokeWidth={1.8} />}
              chevron={false}
              onPress={() => setConfirmDelete(true)}
            />
          </Group>
          {exportData.data && (
            <Note tone="success" icon={CircleCheck}>
              {t("privacy.copyRequested", { date: dates.short(exportData.data.expectedBy) })}
            </Note>
          )}
          {exportData.isError && <Note tone="error">{t("common.error")}</Note>}
        </>
      )}
      <Sheet visible={confirmDelete} onClose={() => setConfirmDelete(false)} title={t("privacy.deleteTitle")}>
        <CareText style={styles.muted}>{t("privacy.deleteBody")}</CareText>
        {remove.isError && <Note tone="error">{t("common.error")}</Note>}
        <Btn title={t("privacy.keepAccount")} onPress={() => setConfirmDelete(false)} />
        <Btn
          kind="danger"
          title={t("privacy.delete")}
          loading={remove.isPending}
          onPress={() =>
            remove.mutate(
              { input: {} },
              {
                onSuccess: async () => {
                  await saveSession(null);
                  setConfirmDelete(false);
                  router.replace("/");
                },
              },
            )
          }
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface },
  title: { fontSize: 17, color: c.text },
  permission: { flexDirection: "row", gap: 10, alignItems: "center" },
  body: { fontSize: 15.5, lineHeight: 22, color: c.text },
  muted: { fontSize: 15.5, lineHeight: 23, color: c.muted },
});
