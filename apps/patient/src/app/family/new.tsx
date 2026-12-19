/** Add family member (29). From booking, the new member becomes the patient. */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { ApiError } from "@carenest/api-client";
import { endpoints, NewFamilyMember, type Relation, type Sex } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Checkbox, Field, Footer, HeaderBar, Note, Pill, Screen } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";
import { useBookingDraft } from "@/lib/booking";

const c = theme.colors;
const RELATIONS: Exclude<Relation, "self">[] = ["father", "mother", "mother_in_law", "father_in_law", "spouse", "other"];
const SEXES: Sex[] = ["female", "male", "other"];

export default function NewMember() {
  const { t } = useTranslation();
  const router = useRouter();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const create = useApiMutation(endpoints.family.create);
  const setDraft = useBookingDraft((state) => state.set);
  const [name, setName] = useState("");
  const [relation, setRelation] = useState<Exclude<Relation, "self"> | null>(null);
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<Sex | null>(null);
  const [phone, setPhone] = useState("");
  const [permission, setPermission] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const digits = phone.replace(/\D/g, "");
  const phoneValid = digits.length === 0 || /^[6-9]\d{9}$/.test(digits);
  const input = {
    fullName: name.trim(),
    relation: relation ?? undefined,
    age: Number(age),
    sex: sex ?? undefined,
    phone: digits ? `+91${digits}` : undefined,
    permissionConfirmed: permission,
  };
  const parsed = NewFamilyMember.safeParse(input);
  const displayName = name.trim() || t("family.thisPerson");

  async function save() {
    if (!parsed.success) return;
    setError(null);
    try {
      const patient = await create.mutateAsync({ input: parsed.data });
      if (from === "booking") setDraft({ patientId: patient.id, redFlags: null, allergiesConfirmed: false, medicinesConfirmed: false });
      router.back();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : t("common.error"));
    }
  }

  return (
    <Screen
      header={<HeaderBar title={t("family.addTitle")} />}
      footer={
        <Footer>
          <Btn testID="family-save" title={t("family.save")} disabled={!parsed.success} loading={create.isPending} onPress={() => void save()} />
        </Footer>
      }
    >
      <Field testID="family-name" label={t("family.fullName")} value={name} onChangeText={setName} autoComplete="name" textContentType="name" />

      <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t("family.relation")}>
        <CareText weight="semibold" style={styles.label}>
          {t("family.relation")}
        </CareText>
        <View style={styles.pills}>
          {RELATIONS.map((value) => (
            <Pill key={value} testID={`relation-${value}`} label={t(`family.relations.${value}`)} selected={relation === value} onPress={() => setRelation(value)} />
          ))}
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.age}>
          <Field
            testID="family-age"
            label={t("family.age")}
            value={age}
            onChangeText={(value) => setAge(value.replace(/\D/g, "").slice(0, 3))}
            keyboardType="number-pad"
            error={age && Number(age) > 120 ? t("family.ageInvalid") : undefined}
          />
        </View>
        <View style={[styles.group, styles.flex]} accessibilityRole="radiogroup" accessibilityLabel={t("family.sexLabel")}>
          <CareText weight="semibold" style={styles.label}>
            {t("family.sexLabel")}
          </CareText>
          <View style={styles.pills}>
            {SEXES.map((value) => (
              <Pill key={value} testID={`sex-${value}`} label={t(`family.sex.${value}`)} selected={sex === value} onPress={() => setSex(value)} />
            ))}
          </View>
        </View>
      </View>

      <Field
        label={t("family.phone")}
        optional
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        hint={t("family.phoneHint")}
        error={phoneValid ? undefined : t("family.phoneInvalid")}
      />

      <Checkbox testID="family-permission" checked={permission} onChange={setPermission}>
        <CareText style={styles.body}>
          {t("family.permission", { name: displayName })}{" "}
          <CareText style={styles.required}>{t("common.required")}</CareText>
        </CareText>
      </Checkbox>
      <CareText style={styles.small}>{t("family.permissionHint")}</CareText>
      {!!error && <Note tone="error">{error}</Note>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  group: { gap: 8 },
  label: { fontSize: 16, color: c.text },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  row: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  age: { width: 110 },
  body: { fontSize: 15.5, lineHeight: 23, color: c.text },
  required: { fontSize: 13.5, color: c.muted },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
});
