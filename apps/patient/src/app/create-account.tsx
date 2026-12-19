// Basic info (new users only). Saved as a draft; Home's Terms sheet creates the account with the consents.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Check } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText } from "@/components/care-text";
import { Btn, Field, Footer, Lead, Pill, Screen, Title } from "@/components/kit";
import { HOME_ROUTE, useOnboarding } from "@/lib/onboarding";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type For = "self" | "family" | "both";

export default function BasicInfoScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [bookingFor, setBookingFor] = useState<For>("self");
  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const emailInvalid = email.trim().length > 0 && !EMAIL.test(email.trim());
  const ready = firstName.trim().length > 0 && fullName.length >= 2 && !emailInvalid;

  function submit() {
    useOnboarding.setState({
      // The account only knows "self" or "family"; anyone booking for others too counts as family.
      account: { fullName, email: email.trim() || undefined, bookingFor: bookingFor === "self" ? "self" : "family" },
    });
    router.replace(HOME_ROUTE);
  }

  const chip = (value: For, label: string) => (
    <Pill testID={`basic-for-${value}`} label={label} icon={Check} selected={bookingFor === value} onPress={() => setBookingFor(value)} />
  );

  return (
    <Screen
      footer={
        <Footer>
          <CareText style={styles.firstTime}>{t("basic.firstTime")}</CareText>
          <Btn testID="create-account-submit" title={t("common.continue")} disabled={!ready} onPress={submit} />
        </Footer>
      }
    >
      <Title>
        {t("basic.titleBefore")}
        <CareText weight="bold" style={styles.accent}>
          {t("basic.titleAccent")}
        </CareText>
        {t("basic.titleAfter")}
      </Title>
      <Lead>{t("basic.lead")}</Lead>
      <Field
        testID="basic-first-name"
        label={t("basic.firstName")}
        value={firstName}
        onChangeText={setFirstName}
        maxLength={40}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
      />
      <Field
        label={t("basic.lastName")}
        optional
        value={lastName}
        onChangeText={setLastName}
        maxLength={39}
        autoComplete="family-name"
        textContentType="familyName"
        autoCapitalize="words"
      />
      <Field
        label={t("auth.email")}
        optional
        placeholder={t("auth.emailHint")}
        error={emailInvalid ? t("auth.invalidEmail") : undefined}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <View style={styles.group}>
        <CareText weight="semibold" style={styles.question}>
          {t("auth.bookingFor")}
        </CareText>
        <View style={styles.pills}>
          {chip("self", t("auth.myself"))}
          {chip("family", t("auth.familyMember"))}
          {chip("both", t("basic.both"))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  accent: { color: theme.colors.primary },
  group: { gap: 10 },
  question: { fontSize: 16, color: theme.colors.text },
  pills: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  firstTime: { fontSize: 13.5, color: theme.colors.muted, textAlign: "center" },
});
