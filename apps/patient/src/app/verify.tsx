// 03 · OTP (with wrong-code state)
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CircleAlert, CircleCheck } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { ApiError, api } from "@carenest/api-client";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, DemoChip, Footer, HeaderBar, Screen, Title } from "@/components/kit";
import { useApiMutation } from "@/lib/api-hooks";
import { demoMode, isReal } from "@/lib/api-runtime";
import { HOME_ROUTE, useOnboarding } from "@/lib/onboarding";

const LENGTH = 6;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export default function VerifyScreen() {
  const { t } = useTranslation();
  const fonts = useCareFonts();
  const router = useRouter();
  const params = useLocalSearchParams<{ resendIn?: string }>();
  const phone = useOnboarding((state) => state.phone);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [autofilled, setAutofilled] = useState(false);
  const [resendAt, setResendAt] = useState(() => Date.now() + Number(params.resendIn ?? 30) * 1000);
  const [now, setNow] = useState(() => Date.now());
  const verify = useApiMutation(endpoints.auth.verifyOtp);
  const send = useApiMutation(endpoints.auth.sendOtp);
  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const display = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function submit(value: string) {
    setError("");
    try {
      const session = await verify.mutateAsync({ input: { phone: `+91${phone}`, code: value } });
      useOnboarding.setState({ welcome: true, isNewUser: session.isNewUser });
      const addresses = session.isNewUser ? [] : await api.request(endpoints.addresses.list, undefined).catch(() => []);
      router.replace(addresses.length ? HOME_ROUTE : "/detect");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "OTP_INVALID")
        setError(t("auth.invalidCode", { count: cause.details?.triesLeft ?? 0 }));
      else if (cause instanceof ApiError && cause.code === "OTP_LOCKED") {
        const seconds = Number(cause.details?.retryAfterSec ?? 30);
        setResendAt(Date.now() + seconds * 1000);
        setError(t("auth.wait", { seconds }));
      } else if (cause instanceof ApiError && cause.code === "OFFLINE") setError(t("common.offline"));
      else setError(cause instanceof Error ? cause.message : t("common.error"));
    }
  }

  async function resend() {
    setError("");
    setCode("");
    try {
      const sent = await send.mutateAsync({ input: { phone: `+91${phone}` } });
      setResendAt(Date.now() + sent.resendInSec * 1000);
      input.current?.focus();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("common.error"));
    }
  }

  return (
    <Screen
      header={<HeaderBar />}
      footer={
        <Footer>
          <Btn
            testID="verify-submit"
            title={t("otp.verify")}
            loading={verify.isPending}
            disabled={code.length !== LENGTH}
            onPress={() => void submit(code)}
          />
        </Footer>
      }
    >
      <Title>{t("otp.title")}</Title>
      <View style={styles.sent}>
        <CareText style={styles.sentText}>
          {t("auth.sentToLead")}
          <CareText weight="bold" style={styles.sentText}>
            {display}
          </CareText>
        </CareText>
        <Btn kind="link" compact title={t("otp.edit")} onPress={() => router.back()} style={styles.change} />
      </View>

      <Pressable
        accessible={false}
        onPress={() => input.current?.focus()}
        style={styles.boxes}
      >
        {Array.from({ length: LENGTH }, (_, index) => (
          <View
            key={index}
            style={[
              styles.box,
              index === code.length && !error && styles.boxActive,
              !!error && styles.boxError,
            ]}
          >
            <CareText style={[styles.digit, { fontFamily: fonts.semibold }]}>{code[index] ?? ""}</CareText>
          </View>
        ))}
        <TextInput
          ref={input}
          testID="sign-in-code"
          accessibilityLabel={t("auth.codeTitle")}
          value={code}
          autoFocus
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          maxLength={LENGTH}
          caretHidden
          onChangeText={(value) => {
            const digits = value.replace(/\D/g, "").slice(0, LENGTH);
            // A whole code arriving at once came from the SMS autofill (or a paste), not typing.
            setAutofilled(digits.length === LENGTH && code.length === 0);
            setCode(digits);
            if (error) setError("");
            if (digits.length === LENGTH) void submit(digits);
          }}
          style={styles.hidden}
        />
      </Pressable>

      {autofilled && !error && (
        <View style={styles.errorRow}>
          <CircleCheck size={20} color={theme.colors.primary} />
          <CareText style={[styles.errorText, { color: theme.colors.primary }]}>{t("otp.autofilled")}</CareText>
        </View>
      )}
      {!!error && (
        <View style={styles.errorRow} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <CircleAlert size={20} color={theme.colors.error} />
          <CareText style={styles.errorText}>{error}</CareText>
        </View>
      )}

      {remaining > 0 ? (
        <CareText style={styles.resendText}>
          {t("otp.resendIn")}
          <CareText weight="bold" style={styles.resendText}>
            {clock(remaining)}
          </CareText>
        </CareText>
      ) : (
        <Btn kind="link" title={t("auth.resend")} loading={send.isPending} onPress={() => void resend()} style={styles.change} />
      )}
      {demoMode && !isReal("auth") && <DemoChip label={t("demo.codeHint")} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sent: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", marginTop: -8 },
  sentText: { fontSize: 16.5, color: theme.colors.muted },
  change: { minHeight: 36, paddingHorizontal: 8 },
  boxes: { flexDirection: "row", gap: 10, marginTop: 8 },
  box: {
    flex: 1,
    aspectRatio: 0.66,
    maxHeight: 76,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: theme.colors.control,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  boxActive: { borderColor: theme.colors.primary, borderWidth: 2 },
  boxError: { borderColor: theme.colors.error },
  digit: { fontSize: 26, color: theme.colors.text },
  hidden: { position: "absolute", opacity: 0, width: 1, height: 1 },
  errorRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  errorText: { flex: 1, fontSize: 16, lineHeight: 23, color: theme.colors.error },
  resendText: { fontSize: 16.5, color: theme.colors.muted },
});
