/** Step 2 — health check (30), with the doctor's order upload when needed (31). */
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { CircleAlert, CircleCheck, Lock, Pencil, Upload } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { api } from "@carenest/api-client";
import { endpoints, RedFlag } from "@carenest/shared";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, Checkbox, EmergencyBar, Footer, HeaderBar, Loading, Note, Pill, Screen } from "@/components/kit";
import { useApiQuery } from "@/lib/api-hooks";
import { useBookingDraft } from "@/lib/booking";
import { useCart } from "@/lib/cart";
import { canPickDocuments, pickDocument } from "@/lib/native";

const c = theme.colors;
const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;

export default function HealthCheck() {
  const { t } = useTranslation();
  const router = useRouter();
  const fonts = useCareFonts();
  const draft = useBookingDraft();
  const lines = useCart((state) => state.lines);
  const patient = useApiQuery(endpoints.family.get, { id: draft.patientId ?? "" }, { enabled: !!draft.patientId });
  const quote = useApiQuery(endpoints.quotes.create, {
    items: lines.map(({ serviceId, quantity, preferenceId }) => ({ serviceId, quantity, preferenceId })),
  });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const needsPrescription = !!quote.data?.needsPrescription;
  const firstName = patient.data?.relation === "self" ? null : patient.data?.fullName.split(" ")[0];
  const ready =
    draft.redFlags === false &&
    draft.allergiesConfirmed &&
    draft.medicinesConfirmed &&
    (!needsPrescription || !!draft.prescription);

  async function pick() {
    setUploadError(null);
    const result = await pickDocument({ type: [...TYPES], copyToCacheDirectory: true });
    const file = !result || result.canceled ? null : result.assets[0];
    if (!file) return;
    const mimeType = TYPES.find((type) => type === file.mimeType);
    if (!mimeType) return setUploadError(t("book.fileType"));
    if ((file.size ?? 0) > MAX_BYTES) return setUploadError(t("book.fileTooBig"));
    setUploading(true);
    try {
      const blob = await (await fetch(file.uri)).blob();
      const ticket = await api.uploads.create({
        purpose: "prescription",
        fileName: file.name,
        mimeType,
        sizeBytes: blob.size,
      });
      await api.uploads.put(ticket, blob);
      const done = await api.uploads.complete({ id: ticket.uploadId });
      draft.set({ prescription: { uploadId: done.uploadId, fileName: done.fileName } });
    } catch {
      setUploadError(t("book.uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Screen
      header={<HeaderBar title={t("book.healthTitle")} step={t("book.step", { step: 2, total: 5 })} />}
      footer={
        <Footer>
          <Btn testID="book-health-continue" title={t("common.continue")} disabled={!ready} onPress={() => router.push("/book/time")} />
        </Footer>
      }
    >
      <EmergencyBar />
      {!patient.data ? (
        <Loading />
      ) : (
        <>
          <View style={styles.card}>
            <CareText weight="bold" accessibilityRole="header" style={styles.cardTitle}>
              {firstName ? t("book.redFlagsOther", { name: firstName }) : t("book.redFlagsSelf")}
            </CareText>
            {RedFlag.options.map((flag) => (
              <View key={flag} style={styles.flag}>
                <CircleAlert size={18} color={c.text} strokeWidth={1.8} style={styles.flagIcon} />
                <CareText style={styles.flagText}>{t(`book.flags.${flag}`)}</CareText>
              </View>
            ))}
            <View style={styles.answers} accessibilityRole="radiogroup">
              <Pill
                testID="red-flags-yes"
                label={t("book.flagsYes")}
                selected={draft.redFlags === true}
                onPress={() => {
                  draft.set({ redFlags: true });
                  router.push("/book/emergency");
                }}
                style={styles.answer}
              />
              <Pill
                testID="red-flags-no"
                label={t("book.flagsNo")}
                selected={draft.redFlags === false}
                onPress={() => draft.set({ redFlags: false })}
                style={styles.answer}
              />
            </View>
          </View>

          <View style={styles.card}>
            <CareText weight="semibold" style={styles.label}>
              {t("book.notesLabel")}
            </CareText>
            <TextInput
              testID="book-notes"
              accessibilityLabel={t("book.notesLabel")}
              multiline
              maxLength={1000}
              value={draft.notes}
              onChangeText={(notes) => draft.set({ notes })}
              placeholder={t("book.notesPlaceholder")}
              placeholderTextColor={c.faint}
              style={[styles.notes, { fontFamily: fonts.regular }]}
            />
            <CareText style={styles.small}>{t("book.notesHint")}</CareText>
          </View>

          <Confirm
            title={t("book.allergies")}
            value={patient.data.allergies ?? t("book.noneRecorded")}
            checked={draft.allergiesConfirmed}
            onChange={(allergiesConfirmed) => draft.set({ allergiesConfirmed })}
            onEdit={() => router.push({ pathname: "/family/[id]", params: { id: patient.data!.id } })}
            testID="confirm-allergies"
          />
          <Confirm
            title={t("book.medicines")}
            value={patient.data.medicines ?? t("book.noneRecorded")}
            checked={draft.medicinesConfirmed}
            onChange={(medicinesConfirmed) => draft.set({ medicinesConfirmed })}
            testID="confirm-medicines"
          />

          {needsPrescription && (
            <View style={styles.card}>
              <CareText weight="bold" style={styles.cardTitle}>
                {t("book.prescriptionTitle")}
              </CareText>
              <CareText style={styles.body}>{t("book.prescriptionBody")}</CareText>
              {!canPickDocuments ? (
                <Note tone="warning">{t("book.uploadUnavailable")}</Note>
              ) : draft.prescription ? (
                <>
                  <Note tone="success" icon={CircleCheck} title={t("book.uploaded")}>
                    {draft.prescription.fileName}
                  </Note>
                  <Btn kind="link" title={t("book.replaceFile")} loading={uploading} onPress={() => void pick()} style={styles.link} />
                </>
              ) : (
                <Btn kind="outline" icon={Upload} title={t("book.uploadFile")} loading={uploading} onPress={() => void pick()} />
              )}
              {!!uploadError && <Note tone="error">{uploadError}</Note>}
            </View>
          )}

          <Note icon={Lock}>{patient.data.visibilityNote}</Note>
        </>
      )}
    </Screen>
  );
}

function Confirm({
  title,
  value,
  checked,
  onChange,
  onEdit,
  testID,
}: {
  title: string;
  value: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  onEdit?: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <CareText weight="bold" style={styles.cardTitle}>
        {title}
      </CareText>
      <CareText weight="semibold" style={styles.value}>
        {value}
      </CareText>
      <Checkbox testID={testID} checked={checked} onChange={onChange}>
        <CareText style={styles.body}>{t("book.stillCorrect")}</CareText>
      </Checkbox>
      {onEdit && <Btn kind="link" icon={Pencil} title={t("book.editInProfile")} onPress={onEdit} style={styles.link} />}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 8,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  cardTitle: { fontSize: 17, lineHeight: 24, color: c.text },
  flag: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  flagIcon: { marginTop: 2 },
  flagText: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
  answers: { flexDirection: "row", gap: 10, marginTop: 8 },
  answer: { flex: 1 },
  label: { fontSize: 16, color: c.text },
  notes: {
    minHeight: 100,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: c.control,
    padding: 14,
    fontSize: 16,
    lineHeight: 23,
    color: c.text,
    textAlignVertical: "top",
  },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  body: { fontSize: 15.5, lineHeight: 22, color: c.text },
  value: { fontSize: 15.5, lineHeight: 22, color: c.muted },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
