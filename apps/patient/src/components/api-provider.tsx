import { useEffect, useState, type PropsWithChildren } from "react";
import {
  ActivityIndicator,
  AppState,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import NetInfo from "@react-native-community/netinfo";
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  I18nextProvider,
  i18n,
  i18nReady,
} from "@carenest/i18n";
import { useRouter } from "expo-router";
import { initializeApi, setApiOnline } from "@/lib/api-runtime";
import { DemoControls } from "./demo-controls";

const queryClient = new QueryClient();
export function ApiProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  useEffect(() => {
    let active = true;
    const updateNetwork = (state: {
      isConnected: boolean | null;
      isInternetReachable: boolean | null;
    }) => {
      const online =
        state.isConnected !== false && state.isInternetReachable !== false;
      setApiOnline(online);
      onlineManager.setOnline(online);
    };
    const unsubscribe = NetInfo.addEventListener(updateNetwork);
    const appState = AppState.addEventListener("change", (state) => {
      if (Platform.OS !== "web") focusManager.setFocused(state === "active");
    });
    void (async () => {
      try {
        updateNetwork(await NetInfo.fetch());
        await i18nReady;
        await initializeApi(() => {
          queryClient.clear();
          router.replace("/");
        });
        if (active) setReady(true);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
      unsubscribe();
      appState.remove();
    };
  }, [router]);
  if (failed)
    return (
      <View style={styles.center}>
        <Text>{i18n.t("common.error")}</Text>
      </View>
    );
  if (!ready)
    return (
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel={i18n.t("common.loading")} />
      </View>
    );
  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <View style={styles.container}>
          {children}
          <DemoControls />
        </View>
      </QueryClientProvider>
    </I18nextProvider>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
});
