import { useEffect } from "react";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import {
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
} from "@expo-google-fonts/noto-sans-devanagari";
import { ApiProvider } from "@/components/api-provider";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    CareSans: PlusJakartaSans_400Regular,
    CareSansSemiBold: PlusJakartaSans_600SemiBold,
    CareSansBold: PlusJakartaSans_700Bold,
    CareHindi: NotoSansDevanagari_400Regular,
    CareHindiSemiBold: NotoSansDevanagari_600SemiBold,
    CareHindiBold: NotoSansDevanagari_700Bold,
  });
  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync();
  }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <ApiProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#F8F9FA" },
        }}
      >
        <Stack.Screen name="index" options={{ animation: "none" }} />
      </Stack>
    </ApiProvider>
  );
}
