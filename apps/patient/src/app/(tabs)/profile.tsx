/** Profile (59) and log out confirmation (63). */
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import {
  Bell,
  CircleUserRound,
  FileText,
  Headset,
  Languages,
  LogOut,
  MapPin,
  ReceiptText,
  ShieldCheck,
  Type,
  UserRound,
} from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type Preferences } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Avatar, Btn, Checkbox, Field, Group, HeaderBar, Loading, Note, Radio, Row, Screen, Sheet, type IconType } from "@/components/kit";
import { SignedOut } from "@/components/signed-out";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";
import { saveSession, useSession } from "@/lib/api-runtime";
import { useCart } from "@/lib/cart";
import { useBookingDraft } from "@/lib/booking";

const c = theme.colors;
const formatPhone = (phone: string) => phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
type SheetName = "details" | "addresses" | "language" | "notifications" | "about" | "logout" | null;

export default function Profile() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const session = useSession((state) => state.session);
  const me = useApiQuery(endpoints.me.get, undefined);
  const addresses = useApiQuery(endpoints.addresses.list, undefined);
  const preferences = useApiMutation(endpoints.me.preferences);
  const logout = useApiMutation(endpoints.auth.logout);
  const [sheet, setSheet] = useState<SheetName>(null);
  const data = me.data;
  const prefs = data?.preferences;
  const icon = (Icon: IconType, color: string = c.primary) => <Icon size={24} color={color} strokeWidth={1.8} />;
  const home = addresses.data?.find((value) => value.id === data?.defaultAddressId) ?? addresses.data?.[0];
  const channels = prefs
    ? (["sms", "whatsapp", "push"] as const).filter((key) => prefs.notifications[key]).map((key) => t(`profile.channels.${key}`))
    : [];
  const setPrefs = (patch: Partial<Preferences>) => preferences.mutate({ input: patch });

  if (!session) {
    return (
      <Screen header={<HeaderBar back={false} title={t("tabs.profile")} />}>
        <SignedOut icon={CircleUserRound} title={t("profile.signedOutTitle")} body={t("profile.signedOutBody")} />
      </Screen>
    );
  }

  return (
    <Screen header={<HeaderBar back={false} title={t("tabs.profile")} />}>
      {me.isLoading && <Loading />}
      {me.isError && <Note tone="error">{t("common.error")}</Note>}
      {data && prefs && (
        <>
          <View style={styles.head}>
            <Avatar name={data.fullName} size={72} />
            <View style={styles.flex}>
              <CareText weight="bold" accessibilityRole="header" style={styles.name}>
                {data.fullName}
              </CareText>
              <CareText style={styles.muted}>{formatPhone(data.phone)}</CareText>
              {!!data.email && <CareText style={styles.muted}>{data.email}</CareText>}
            </View>
          </View>
          <Group>
            <Row first title={t("profile.details")} left={icon(UserRound)} onPress={() => setSheet("details")} />
            <Row
              title={t("profile.addresses")}
              subtitle={home ? `${t(`address.${home.label}`)}: ${home.area}` : null}
              left={icon(MapPin)}
              onPress={() => setSheet("addresses")}
            />
            <Row title={t("profile.payments")} left={icon(ReceiptText)} onPress={() => router.push("/bookings")} />
            <Row
              testID="profile-language"
              title={t("profile.language")}
              subtitle={t(`profile.languages.${i18n.language.startsWith("hi") ? "hi" : "en"}`)}
              left={icon(Languages)}
              onPress={() => setSheet("language")}
            />
            <Row
              testID="profile-text-size"
              title={t("profile.textSize")}
              subtitle={t(`profile.sizes.${prefs.textSize}`)}
              left={icon(Type)}
              onPress={() => router.push("/text-size")}
            />
            <Row title={t("profile.notifications")} subtitle={channels.join(", ") || t("profile.off")} left={icon(Bell)} onPress={() => setSheet("notifications")} />
            <Row title={t("profile.privacy")} left={icon(ShieldCheck)} onPress={() => router.push("/privacy")} />
            <Row title={t("profile.help")} left={icon(Headset)} onPress={() => router.push("/help")} />
            <Row
              title={t("profile.about")}
              subtitle={t("profile.version", { version: Constants.expoConfig?.version ?? "1.0.0" })}
              left={icon(FileText)}
              onPress={() => setSheet("about")}
            />
          </Group>
          <View style={styles.footerRow}>
            <Btn testID="profile-logout" kind="link" icon={LogOut} title={t("profile.logout")} onPress={() => setSheet("logout")} style={styles.link} />
            <Btn kind="dangerLink" title={t("profile.delete")} onPress={() => router.push("/privacy")} style={styles.link} />
          </View>

          <DetailsSheet visible={sheet === "details"} onClose={() => setSheet(null)} name={data.fullName} email={data.email} />

          <Sheet visible={sheet === "addresses"} onClose={() => setSheet(null)} title={t("profile.addresses")}>
            {addresses.data?.map((value) => (
              <View key={value.id} style={styles.address}>
                <CareText weight="semibold" style={styles.body}>
                  {t(`address.${value.label}`)}
                </CareText>
                <CareText style={styles.muted}>{value.oneLine}</CareText>
              </View>
            ))}
            <Btn
              kind="outline"
              icon={MapPin}
              title={t("book.newAddress")}
              onPress={() => {
                setSheet(null);
                router.push("/location");
              }}
            />
          </Sheet>

          <Sheet visible={sheet === "language"} onClose={() => setSheet(null)} title={t("profile.language")}>
            {(["en", "hi"] as const).map((lng) => (
              <Radio
                key={lng}
                testID={`language-${lng}`}
                selected={i18n.language.startsWith(lng)}
                label={t(`profile.languages.${lng}`)}
                onPress={() => {
                  void i18n.changeLanguage(lng);
                  setPrefs({ language: lng });
                  setSheet(null);
                }}
              />
            ))}
          </Sheet>

          <Sheet visible={sheet === "notifications"} onClose={() => setSheet(null)} title={t("profile.notifications")}>
            {(["sms", "whatsapp", "push"] as const).map((key) => (
              <Checkbox
                key={key}
                checked={prefs.notifications[key]}
                onChange={(value) => setPrefs({ notifications: { ...prefs.notifications, [key]: value } })}
              >
                <CareText style={styles.body}>{t(`profile.channels.${key}`)}</CareText>
              </Checkbox>
            ))}
            <CareText style={styles.muted}>{t("profile.notificationsHint")}</CareText>
            <Btn title={t("common.done")} onPress={() => setSheet(null)} />
          </Sheet>

          <Sheet visible={sheet === "about"} onClose={() => setSheet(null)} title={t("profile.about")}>
            <CareText style={styles.body}>{t("profile.aboutBody")}</CareText>
            <CareText style={styles.muted}>{t("profile.version", { version: Constants.expoConfig?.version ?? "1.0.0" })}</CareText>
            <Btn title={t("common.done")} onPress={() => setSheet(null)} />
          </Sheet>

          <Sheet visible={sheet === "logout"} onClose={() => setSheet(null)} title={t("profile.logoutTitle")}>
            <CareText style={styles.muted}>{t("profile.logoutBody")}</CareText>
            <Btn title={t("profile.stay")} onPress={() => setSheet(null)} />
            <Btn
              testID="profile-logout-confirm"
              kind="outline"
              title={t("profile.logout")}
              loading={logout.isPending}
              onPress={() =>
                logout.mutate(
                  { input: { refreshToken: session.refreshToken } },
                  {
                    // Signed out on this phone even if the server call failed.
                    onSettled: async () => {
                      await saveSession(null);
                      useCart.getState().clear();
                      useBookingDraft.getState().reset();
                      setSheet(null);
                      router.replace("/");
                    },
                  },
                )
              }
            />
          </Sheet>
        </>
      )}
    </Screen>
  );
}

function DetailsSheet({ visible, onClose, name, email }: { visible: boolean; onClose: () => void; name: string; email: string | null }) {
  const { t } = useTranslation();
  const update = useApiMutation(endpoints.me.update);
  const [fullName, setFullName] = useState(name);
  const [mail, setMail] = useState(email ?? "");
  const emailValid = !mail.trim() || /^\S+@\S+\.\S+$/.test(mail.trim());
  return (
    <Sheet visible={visible} onClose={onClose} title={t("profile.details")}>
      <Field label={t("profile.fullName")} value={fullName} onChangeText={setFullName} autoComplete="name" />
      <Field
        label={t("auth.email")}
        optional
        value={mail}
        onChangeText={setMail}
        keyboardType="email-address"
        autoCapitalize="none"
        error={emailValid ? undefined : t("auth.invalidEmail")}
      />
      {update.isError && <Note tone="error">{t("common.error")}</Note>}
      <Btn
        title={t("common.save")}
        disabled={fullName.trim().length < 2 || !emailValid}
        loading={update.isPending}
        onPress={() =>
          update.mutate(
            { input: { fullName: fullName.trim(), ...(mail.trim() ? { email: mail.trim() } : {}) } },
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
  muted: { fontSize: 15, lineHeight: 22, color: c.muted },
  body: { fontSize: 16, lineHeight: 23, color: c.text },
  footerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { paddingHorizontal: 0 },
  address: { gap: 2, paddingVertical: 8 },
});
