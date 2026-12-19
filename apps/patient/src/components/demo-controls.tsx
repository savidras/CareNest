import { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@carenest/api-client";
import { useTranslation } from "@carenest/i18n";
import { Button, TextField } from "@carenest/ui";
import {
  demoMode,
  isReal,
  mock,
  saveSession,
  useSession,
} from "@/lib/api-runtime";

export function DemoControls() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const session = useSession((state) => state.session);
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("CN-20341");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [late, setLate] = useState(false);
  // The panel drives mock bookings; its sign-in shortcut only works against mock sign-in.
  const enabled = demoMode && !isReal("bookings");
  useEffect(() => {
    if (!enabled) return;
    return mock.demo.onPush((push) => {
      setNotice(t(`demo.push.${push.type.replaceAll(".", "_")}`));
    });
  }, [enabled, t]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  if (!enabled) return null;
  const run = async (action: () => unknown | Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await queryClient.invalidateQueries({ queryKey: ["api"] });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("common.error"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {!!notice && (
        <Text
          testID="carenest-demo-toast"
          accessibilityRole="alert"
          style={styles.toast}
        >
          {notice}
        </Text>
      )}
      <Pressable
        testID="carenest-demo-open"
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={styles.launcher}
      >
        <Text style={styles.launcherText}>{t("demo.open")}</Text>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <ScrollView contentContainerStyle={styles.panel}>
            <Text style={styles.heading}>{t("demo.title")}</Text>
            <Text>{t("demo.simulated")}</Text>
            {!session && !isReal("auth") && (
              <Button
                testID="carenest-demo-sign-in"
                title={t("demo.signIn")}
                loading={busy}
                onPress={() =>
                  void run(async () => {
                    const phone = "+919876543210";
                    await api.auth.sendOtp({ phone });
                    await saveSession(
                      await api.auth.verifyOtp({ phone, code: "123456" }),
                    );
                    queryClient.clear();
                  })
                }
              />
            )}
            <Text>{t("demo.codeHint")}</Text>
            <TextField
              label={t("demo.bookingId")}
              value={id}
              onChangeText={setId}
              autoCapitalize="characters"
            />
            <Button
              testID="carenest-demo-next-update"
              title={t("demo.nextUpdate")}
              disabled={!session || busy}
              onPress={() => void run(() => mock.demo.nextUpdate(id))}
            />
            <Button
              title={late ? t("demo.normalArrival") : t("demo.makeLate")}
              disabled={busy}
              onPress={() => {
                mock.demo.makeItLate(late ? 0 : 20);
                setLate(!late);
              }}
            />
            <Button
              title={t("demo.failPayment")}
              disabled={busy}
              onPress={() => {
                mock.demo.failNextPayment();
                setNotice(t("demo.failureQueued"));
              }}
            />
            <Button
              title={t("demo.declineApproval")}
              disabled={!session || busy}
              onPress={() => void run(() => mock.demo.declineApproval(id))}
            />
            <Button
              testID="carenest-demo-close"
              title={t("demo.close")}
              onPress={() => setOpen(false)}
            />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
const styles = StyleSheet.create({
  launcher: {
    position: "absolute",
    bottom: 72,
    right: 16,
    padding: 12,
    backgroundColor: "#176B5B",
    borderRadius: 12,
  },
  launcherText: { color: "#FFFFFF", fontWeight: "600" },
  toast: {
    position: "absolute",
    top: 56,
    left: 16,
    right: 16,
    backgroundColor: "#E8F3EE",
    color: "#182B26",
    padding: 16,
    borderRadius: 12,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#00000066",
    paddingTop: 80,
  },
  panel: {
    backgroundColor: "#FFFFFF",
    padding: 24,
    paddingBottom: 40,
    gap: 16,
  },
  heading: { fontSize: 22, fontWeight: "700" },
});
