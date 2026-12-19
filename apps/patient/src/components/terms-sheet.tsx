// New users agree to the terms over the dimmed Home page; agreeing creates the account from the basic-info draft.
import { useEffect, useState } from "react";
import { Linking, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { ShieldCheck } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { ApiError } from "@carenest/api-client";
import { CareText } from "./care-text";
import { Btn, Group, IconCircle, Note, Row, Sheet } from "./kit";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";
import { useOnboarding } from "@/lib/onboarding";

const CONSENT_VERSION = "2026-12";

export function TermsSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const account = useOnboarding((state) => state.account);
  const me = useApiQuery(endpoints.me.get, undefined);
  const create = useApiMutation(endpoints.me.create);
  const [error, setError] = useState("");
  const termsUrl = process.env.EXPO_PUBLIC_TERMS_URL;
  const privacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL;
  const missingProfile = !account && me.data?.fullName === "";

  // The app was closed between the code and the terms: the draft is gone, so ask for the basic info again.
  useEffect(() => {
    if (missingProfile) {
      useOnboarding.setState({ isNewUser: true });
      router.replace("/create-account");
    }
  }, [missingProfile, router]);

  async function agree() {
    if (!account) return;
    setError("");
    const granted = { terms: true, privacy_notice: true, whatsapp_updates: useOnboarding.getState().whatsapp, tips_offers: false };
    try {
      await create.mutateAsync({
        input: {
          ...account,
          consents: Object.entries(granted).map(([type, value]) => ({
            type: type as keyof typeof granted,
            granted: value,
            version: CONSENT_VERSION,
          })),
        },
      });
      useOnboarding.setState({ account: null, isNewUser: false });
    } catch (cause) {
      setError(cause instanceof ApiError && cause.code === "OFFLINE" ? t("common.offline") : t("common.error"));
    }
  }

  return (
    // Agreeing is required before booking, so the sheet can't be dismissed.
    <Sheet visible={!!account} onClose={() => undefined}>
      <IconCircle icon={ShieldCheck} size={56} />
      <CareText weight="bold" accessibilityRole="header" style={styles.title}>
        {t("terms.title")}
      </CareText>
      <CareText style={styles.body}>{t("terms.body")}</CareText>
      <Group>
        <Row
          first
          title={t("terms.termsRow")}
          onPress={termsUrl ? () => void Linking.openURL(termsUrl) : undefined}
        />
        <Row
          title={t("terms.privacyRow")}
          onPress={privacyUrl ? () => void Linking.openURL(privacyUrl) : undefined}
        />
      </Group>
      <CareText style={styles.agreement}>{t("terms.agreement")}</CareText>
      {!!error && <Note tone="error">{error}</Note>}
      <Btn testID="terms-agree" title={t("terms.agree")} loading={create.isPending} onPress={() => void agree()} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 21, lineHeight: 28, color: theme.colors.text },
  body: { fontSize: 15.5, lineHeight: 23, color: theme.colors.muted },
  agreement: { fontSize: 13.5, lineHeight: 20, color: theme.colors.muted },
});
