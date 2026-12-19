/** Category page (15–20): description, "Choose a type" chips, grouped services, footnote. */
import { useRef, type ComponentRef } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Phone, Search, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, CareIcon, HeaderBar, Loading, MAX_WIDTH, Note, SectionTitle, OfflineBanner } from "@/components/kit";
import { CartBar, ServiceRow, subcategoryIcon, useAddToCart } from "@/components/catalogue";
import { useApiQuery } from "@/lib/api-hooks";

const c = theme.colors;

export default function CategoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const category = useApiQuery(endpoints.categories.get, { slug: String(slug) });
  const { add, sheets } = useAddToCart();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const listY = useRef(0);
  const sectionY = useRef<Record<number, number>>({});
  const data = category.data;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <OfflineBanner />
      <HeaderBar
        title={data?.name ?? t(`catalogue.categoryNames.${slug}`, { defaultValue: "" })}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("services.searchIn")}
            hitSlop={8}
            onPress={() => router.push({ pathname: "/services", params: { focus: "1" } })}
            style={styles.headerIcon}
          >
            <Search size={24} color={c.text} strokeWidth={1.9} />
          </Pressable>
        }
      />
      <ScrollView ref={scroll} style={styles.flex} contentContainerStyle={styles.scroll}>
        {category.isLoading && <Loading />}
        {category.isError && (
          <View style={styles.inner}>
            <Note tone="error" title={t("common.error")}>
              <Btn kind="link" title={t("common.retry")} onPress={() => void category.refetch()} style={styles.link} />
            </Note>
          </View>
        )}
        {data && (
          <>
            <View style={styles.top}>
              <View style={[styles.inner, styles.topInner]}>
                <View style={styles.intro}>
                  <CareIcon name={data.iconKey} size={76} />
                  <CareText style={styles.description}>{data.description}</CareText>
                </View>
                {!!data.emergencyWarning && (
                  <View style={styles.emergency} accessibilityRole="alert">
                    <TriangleAlert size={26} color={c.error} strokeWidth={1.9} />
                    <View style={styles.flex}>
                      <CareText weight="bold" style={styles.emergencyTitle}>
                        {t("services.emergencyTitle")}
                      </CareText>
                      <CareText style={styles.emergencyBody}>{data.emergencyWarning}</CareText>
                      <Btn
                        kind="danger"
                        compact
                        icon={Phone}
                        title={t("welcome.call")}
                        accessibilityLabel={t("welcome.callEmergency")}
                        onPress={() => void Linking.openURL("tel:112")}
                        style={styles.call112}
                      />
                    </View>
                  </View>
                )}
                {data.subcategories.length > 1 && (
                  <>
                    <CareText style={styles.chooseLabel}>{t("services.chooseType")}</CareText>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                      {data.subcategories.map((group, index) => (
                        <Pressable
                          key={group.name}
                          accessibilityRole="button"
                          accessibilityLabel={group.name}
                          onPress={() =>
                            scroll.current?.scrollTo({ y: listY.current + (sectionY.current[index] ?? 0) - 8, animated: true })
                          }
                          style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
                        >
                          <CareIcon name={subcategoryIcon(data.slug, index, group.services[0]?.imageKey)} size={62} />
                          <CareText weight="semibold" style={styles.chipLabel} numberOfLines={3}>
                            {group.name}
                          </CareText>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </>
                )}
              </View>
            </View>
            <View style={[styles.inner, styles.list]} onLayout={(event) => (listY.current = event.nativeEvent.layout.y)}>
              {data.subcategories.length === 0 && <Note>{t("catalogue.emptyCategory")}</Note>}
              {data.subcategories.map((group, index) => (
                <View
                  key={group.name}
                  style={styles.section}
                  onLayout={(event) => (sectionY.current[index] = event.nativeEvent.layout.y)}
                >
                  <SectionTitle>{group.name}</SectionTitle>
                  {group.services.map((service) => (
                    <ServiceRow key={service.id} service={service} onAdd={add} />
                  ))}
                </View>
              ))}
              {!!data.footnote && <Note>{data.footnote}</Note>}
            </View>
          </>
        )}
      </ScrollView>
      <CartBar />
      {sheets}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.surface },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, backgroundColor: c.background, paddingBottom: 32 },
  inner: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center", paddingHorizontal: 20 },
  headerIcon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  top: { backgroundColor: c.surface },
  topInner: { paddingTop: 18, paddingBottom: 20, gap: 14 },
  intro: { flexDirection: "row", alignItems: "center", gap: 16 },
  description: { flex: 1, fontSize: 16, lineHeight: 23, color: c.muted },
  emergency: { flexDirection: "row", gap: 12, padding: 16, borderRadius: 14, backgroundColor: c.errorSurface },
  emergencyTitle: { fontSize: 16.5, lineHeight: 23, color: c.text },
  emergencyBody: { fontSize: 15.5, lineHeight: 23, color: c.text, marginTop: 2 },
  call112: { alignSelf: "flex-start", marginTop: 12 },
  chooseLabel: { fontSize: 14.5, color: c.muted },
  chips: { gap: 14, paddingRight: 8 },
  chip: { width: 82, alignItems: "center", gap: 6 },
  chipLabel: { fontSize: 13.5, lineHeight: 18, color: c.text, textAlign: "center" },
  pressed: { opacity: 0.75 },
  list: { paddingTop: 24, gap: 26 },
  section: { gap: 12 },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
