import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import { CalendarDays, CircleUserRound, House, LayoutGrid, Users } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import type { IconType } from "@/components/kit";
import { useCareFonts, useTextSize } from "@/components/care-text";
import { endpoints } from "@carenest/shared";
import { useApiQuery } from "@/lib/api-hooks";

function TabIcon({ Icon, focused }: { Icon: IconType; focused: boolean }) {
  return (
    <View style={[styles.pill, focused && styles.pillOn]}>
      <Icon size={24} color={focused ? theme.colors.primary : theme.colors.muted} strokeWidth={1.9} />
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const fonts = useCareFonts();
  const me = useApiQuery(endpoints.me.get, undefined);
  const textSize = me.data?.preferences.textSize;
  useEffect(() => {
    if (textSize) useTextSize.setState({ size: textSize });
  }, [textSize]);
  const tab = (Icon: IconType, title: string) => ({
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => <TabIcon Icon={Icon} focused={focused} />,
  });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12.5, marginTop: 2 },
        tabBarStyle: { borderTopColor: theme.colors.border, minHeight: 64, paddingTop: 6 },
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Tabs.Screen name="home" options={tab(House, t("tabs.home"))} />
      <Tabs.Screen name="services" options={tab(LayoutGrid, t("tabs.services"))} />
      <Tabs.Screen name="bookings" options={tab(CalendarDays, t("tabs.bookings"))} />
      <Tabs.Screen name="family" options={tab(Users, t("tabs.family"))} />
      <Tabs.Screen name="profile" options={tab(CircleUserRound, t("tabs.profile"))} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pill: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  pillOn: { backgroundColor: theme.colors.selected },
});
