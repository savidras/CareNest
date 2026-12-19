/** All services (12), search results (13) and no results (14). */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Phone, Search, X } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints } from "@carenest/shared";
import { CareText, useCareFonts } from "@/components/care-text";
import { Btn, CareIcon, Group, HeaderBar, IconCircle, Loading, Note, Pill, Row, Screen } from "@/components/kit";
import { CartBar, ServiceRow, useAddToCart } from "@/components/catalogue";
import { useApiQuery } from "@/lib/api-hooks";
import { useCareTeam } from "@/lib/support";

const c = theme.colors;

export default function ServicesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const fonts = useCareFonts();
  const params = useLocalSearchParams<{ focus?: string; q?: string }>();
  const [query, setQuery] = useState(typeof params.q === "string" ? params.q : "");
  const [debounced, setDebounced] = useState(query.trim());
  const [focused, setFocused] = useState(false);
  const { add, sheets } = useAddToCart();
  const careTeam = useCareTeam();

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const categories = useApiQuery(endpoints.categories.list, undefined);
  const search = useApiQuery(endpoints.search.get, { q: debounced }, { enabled: debounced.length > 0 });
  const searching = debounced.length > 0;
  const active = searching ? search : categories;
  const services = search.data?.services ?? [];

  return (
    <Screen
      header={<HeaderBar back={false} title={t("tabs.services")} />}
      footer={<CartBar />}
      contentStyle={styles.content}
    >
      <View style={styles.field}>
        <CareText weight="semibold" style={styles.label} nativeID="services-search-label">
          {t("services.searchLabel")}
        </CareText>
        <View style={[styles.inputWrap, focused && { borderColor: c.primary }]}>
          <Search size={20} color={c.muted} strokeWidth={1.9} />
          <TextInput
            testID="services-search"
            accessibilityLabel={t("services.searchLabel")}
            autoFocus={params.focus === "1"}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={t("services.searchPlaceholder")}
            placeholderTextColor={c.faint}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.input, { fontFamily: fonts.regular }]}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("services.clear")}
              hitSlop={8}
              onPress={() => {
                setQuery("");
                setDebounced("");
              }}
              style={styles.clear}
            >
              <X size={20} color={c.muted} />
            </Pressable>
          )}
        </View>
        {searching && search.data && services.length > 0 && (
          <CareText style={styles.count} accessibilityLiveRegion="polite">
            {t("services.results", { count: services.length })}
          </CareText>
        )}
      </View>

      {active.isLoading && <Loading />}
      {active.isError && (
        <Note tone="error" title={t("common.error")}>
          <Btn kind="link" title={t("common.retry")} onPress={() => void active.refetch()} style={styles.link} />
        </Note>
      )}

      {!searching && categories.data && (
        <Group>
          {[
            ...categories.data,
            {
              slug: "urgent",
              name: t("catalogue.categoryNames.urgent"),
              subtitle: t("home.urgentBody"),
              iconKey: "ambulance",
            },
          ].map((category, index) => (
            <Row
              key={category.slug}
              first={index === 0}
              testID={`category-${category.slug}`}
              title={category.name}
              subtitle={category.subtitle}
              left={<CareIcon name={category.iconKey} size={58} />}
              onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: category.slug } })}
            />
          ))}
        </Group>
      )}

      {searching &&
        search.data &&
        services.map((service) => <ServiceRow key={service.id} service={service} onAdd={add} />)}

      {searching && search.data && services.length === 0 && (
        <View style={styles.empty} accessibilityLiveRegion="polite">
          <IconCircle icon={Search} size={52} />
          <CareText weight="bold" style={styles.emptyTitle}>
            {t("services.noMatch", { query: debounced })}
          </CareText>
          <CareText style={styles.emptyBody}>{t("services.noMatchBody")}</CareText>
          {search.data.suggestions.length > 0 && (
            <View style={styles.suggestions}>
              {search.data.suggestions.map((word) => (
                <Pill key={word} label={word} onPress={() => setQuery(word)} />
              ))}
            </View>
          )}
          <Btn
            kind="outline"
            icon={Phone}
            title={t("help.callCareTeam")}
            disabled={!careTeam.support}
            onPress={careTeam.call}
            style={styles.call}
          />
        </View>
      )}
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  field: { gap: 8 },
  label: { fontSize: 16, color: c.text },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 56,
    paddingLeft: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: c.control,
    backgroundColor: c.surface,
  },
  input: { flex: 1, minHeight: 54, fontSize: 16.5, color: c.text },
  clear: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  count: { fontSize: 14, color: c.muted },
  link: { alignSelf: "flex-start", paddingHorizontal: 0 },
  empty: { alignItems: "center", gap: 6, paddingTop: 28 },
  emptyTitle: { fontSize: 17.5, lineHeight: 24, color: c.text, textAlign: "center", marginTop: 10 },
  emptyBody: { fontSize: 15.5, lineHeight: 22, color: c.muted, textAlign: "center" },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center", marginTop: 10 },
  call: { alignSelf: "stretch", marginTop: 14 },
});
