/** Home (10), home with an upcoming visit (54) and its loading skeleton (09). */
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bell, ChevronDown, ChevronRight, Headset, MapPin, Search, ShoppingCart, UserRound } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import type { HomeFeed } from "@carenest/shared";
import { CareText, useCareFonts } from "@/components/care-text";
import { Avatar, Badge, Btn, CareIcon, EmergencyBar, IconCircle, MAX_WIDTH, Note, SectionTitle, Skeleton, OfflineBanner } from "@/components/kit";
import { CartBar, ServiceTile, useAddToCart } from "@/components/catalogue";
import { useHomeFeed } from "@/lib/api-hooks";
import { cartCount, useCart } from "@/lib/cart";
import { useCareTeam } from "@/lib/support";
import { TermsSheet } from "@/components/terms-sheet";

const c = theme.colors;
const GAP = 10;

function Band({ children, style, inner }: { children: ReactNode; style?: ViewStyle; inner?: ViewStyle }) {
  return (
    <View style={style}>
      <View style={[styles.bandInner, inner]}>{children}</View>
    </View>
  );
}

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const fonts = useCareFonts();
  const { width } = useWindowDimensions();
  const feed = useHomeFeed();
  const items = useCart((state) => cartCount(state.lines));
  const { add, sheets } = useAddToCart();
  const careTeam = useCareTeam();
  // Whole pixels with a little slack: exact thirds can round past the row on Android and wrap.
  const tileWidth = Math.floor((Math.min(width, MAX_WIDTH) - 40 - GAP * 2) / 3) - 1;
  const date = new Intl.DateTimeFormat(i18n.language.startsWith("hi") ? "hi-IN" : "en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const data: HomeFeed | undefined = feed.data;
  const unread = data?.unreadNotifications ?? 0;

  const top = (
    <Band style={styles.top} inner={styles.topInner}>
      {data ? (
        <>
          <View style={styles.topRow}>
            <Pressable
              testID="home-address"
              accessibilityRole="button"
              accessibilityLabel={data.address ? `${t("home.changeAddress")}: ${data.address.oneLine}` : t("home.addAddress")}
              onPress={() => router.push("/location")}
              style={styles.address}
            >
              <MapPin size={24} color={c.primary} strokeWidth={1.9} />
              <View style={styles.flex}>
                <View style={styles.addressLabel}>
                  <CareText weight="bold" style={styles.addressTitle}>
                    {data.address ? t(`address.${data.address.label}`) : t("home.addAddress")}
                  </CareText>
                  <ChevronDown size={18} color={c.text} strokeWidth={2.2} />
                </View>
                <CareText numberOfLines={1} style={styles.addressLine}>
                  {data.address?.oneLine ?? t("home.addAddressHint")}
                </CareText>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread ? t("home.notifications", { count: unread }) : t("home.notificationsNone")}
              hitSlop={6}
              onPress={() => router.push("/bookings")}
              style={styles.iconBtn}
            >
              <Bell size={25} color={c.text} strokeWidth={1.8} />
              {unread > 0 && <Dot count={unread} />}
            </Pressable>
            <Pressable
              testID="home-cart"
              accessibilityRole="button"
              accessibilityLabel={items ? t("home.cartCount", { count: items }) : t("home.cart")}
              hitSlop={6}
              onPress={() => router.push("/cart")}
              style={styles.iconBtn}
            >
              <ShoppingCart size={25} color={c.text} strokeWidth={1.8} />
              {items > 0 && <Dot count={items} />}
            </Pressable>
          </View>
          <CareText weight="bold" accessibilityRole="header" style={styles.hello}>
            {data.greetingName ? t("home.hello", { name: data.greetingName }) : t("home.helloGuest")}
          </CareText>
          <Pressable
            testID="home-search"
            accessibilityRole="search"
            accessibilityLabel={t("services.searchLabel")}
            onPress={() => router.push({ pathname: "/services", params: { focus: "1" } })}
            style={styles.search}
          >
            <Search size={22} color={c.muted} strokeWidth={1.9} />
            <CareText numberOfLines={1} style={[styles.searchText, { fontFamily: fonts.regular }]}>
              {t("home.search")}
            </CareText>
          </Pressable>
        </>
      ) : (
        <>
          <Skeleton style={styles.skelLine} />
          <Skeleton style={styles.skelSearch} />
        </>
      )}
    </Band>
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <OfflineBanner />
      <ScrollView testID="home-screen" contentContainerStyle={styles.scroll}>
        {top}
        {feed.isError && !data ? (
          <Band inner={styles.section}>
            <Note tone="error" title={t("home.loadFailed")}>
              <Btn kind="link" title={t("common.retry")} onPress={() => void feed.refetch()} style={styles.retry} />
            </Note>
          </Band>
        ) : !data ? (
          <Band inner={styles.section}>
            <View style={styles.grid} accessibilityLabel={t("common.loading")}>
              {Array.from({ length: 9 }, (_, index) => (
                <Skeleton key={index} style={{ width: tileWidth, height: tileWidth * 0.86, borderRadius: 18 }} />
              ))}
            </View>
          </Band>
        ) : (
          <>
            <Band inner={styles.section}>
              <SectionTitle>{t("home.whatCare")}</SectionTitle>
              <View style={styles.grid}>
                {data.categories.map((category) => (
                  <Pressable
                    key={category.slug}
                    testID={`category-${category.slug}`}
                    accessibilityRole="button"
                    accessibilityLabel={category.name}
                    onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: category.slug } })}
                    style={({ pressed }) => [styles.catTile, { width: tileWidth }, pressed && styles.pressed]}
                  >
                    <View style={[styles.catArt, { height: tileWidth * 0.62 }]}>
                      <CareIcon name={category.iconKey} size={tileWidth * 0.56} tile={false} />
                    </View>
                    <CareText weight="semibold" numberOfLines={2} style={styles.catName}>
                      {category.name}
                    </CareText>
                  </Pressable>
                ))}
              </View>
              <Pressable
                testID="home-urgent"
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/category/[slug]", params: { slug: "urgent" } })}
                style={({ pressed }) => [styles.urgent, pressed && styles.pressed]}
              >
                <CareIcon name="ambulance" size={56} style={styles.urgentIcon} />
                <View style={styles.flex}>
                  <CareText weight="bold" style={styles.urgentTitle}>
                    {t("home.urgentTitle")}
                  </CareText>
                  <CareText style={styles.urgentBody}>{t("home.urgentBody")}</CareText>
                </View>
                <ChevronRight size={22} color={c.text} />
              </Pressable>
              <EmergencyBar />
            </Band>

            {data.upcomingVisit && (
              <Band inner={styles.section}>
                <SectionTitle>{t("home.upcoming")}</SectionTitle>
                <Pressable
                  testID="home-upcoming"
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/booking/[id]", params: { id: data.upcomingVisit!.id } })}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                >
                  <View style={styles.cardHead}>
                    <CareText weight="semibold" style={styles.cardTitle}>
                      {data.upcomingVisit.serviceName}
                    </CareText>
                    <ChevronRight size={22} color={c.text} />
                  </View>
                  <CareText style={styles.cardMeta}>
                    {data.upcomingVisit.patientName} · {date.format(new Date(data.upcomingVisit.window.start))} ·{" "}
                    {data.upcomingVisit.window.label}
                  </CareText>
                  <Badge tone="success" icon={UserRound} label={data.upcomingVisit.headline} />
                </Pressable>
              </Band>
            )}

            <Band inner={styles.sectionTight}>
              <View style={styles.padded}>
                <SectionTitle>{t("home.mostBooked")}</SectionTitle>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {data.mostBooked.map((service) => (
                  <ServiceTile key={service.id} service={service} onAdd={add} />
                ))}
              </ScrollView>
            </Band>

            <Band style={styles.warmBand} inner={styles.sectionTight}>
              <View style={styles.padded}>
                <SectionTitle>{t("home.forParents")}</SectionTitle>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {data.forParents.map((service) => (
                  <ServiceTile key={service.id} service={service} onAdd={add} warm />
                ))}
              </ScrollView>
            </Band>

            <Band inner={styles.section}>
              {data.bookAgain.length > 0 && (
                <>
                  <SectionTitle>{t("home.bookAgain")}</SectionTitle>
                  {data.bookAgain.map((entry) => (
                    <View key={entry.serviceId} style={[styles.card, styles.cardRow]}>
                      <Avatar name={entry.professionalName} />
                      <View style={styles.flex}>
                        <CareText weight="semibold" style={styles.cardTitle}>
                          {entry.serviceName}
                        </CareText>
                        <CareText style={styles.cardMeta}>
                          {t("home.lastOn", { name: entry.professionalName, date: date.format(new Date(entry.lastOn)) })}
                        </CareText>
                      </View>
                      <Btn
                        kind="outline"
                        compact
                        title={t("home.rebook")}
                        accessibilityLabel={`${t("home.rebook")}: ${entry.serviceName}`}
                        onPress={() => router.push({ pathname: "/service/[id]", params: { id: entry.serviceId } })}
                      />
                    </View>
                  ))}
                </>
              )}
              <View style={[styles.card, styles.cardRow]}>
                <IconCircle icon={Headset} />
                <View style={styles.flex}>
                  <CareText weight="semibold" style={styles.cardTitle}>
                    {t("home.notSureTitle")}
                  </CareText>
                  <CareText style={styles.cardMeta}>{t("home.notSureBody", { hours: data.supportHours })}</CareText>
                </View>
                <Btn
                  kind="outline"
                  compact
                  title={t("home.call")}
                  accessibilityLabel={t("help.callCareTeam")}
                  disabled={!careTeam.support}
                  onPress={careTeam.call}
                />
              </View>
              {!!data.priceNote && <CareText style={styles.priceNote}>{data.priceNote}</CareText>}
            </Band>
          </>
        )}
      </ScrollView>
      <CartBar />
      {sheets}
      <TermsSheet />
    </SafeAreaView>
  );
}

function Dot({ count }: { count: number }) {
  return (
    <View style={styles.dot} accessible={false}>
      <CareText weight="bold" style={styles.dotText}>
        {count > 9 ? "9+" : count}
      </CareText>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.surface },
  scroll: { flexGrow: 1, backgroundColor: c.background, paddingBottom: 24 },
  flex: { flex: 1 },
  bandInner: { width: "100%", maxWidth: MAX_WIDTH, alignSelf: "center" },
  top: { backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border },
  topInner: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18, gap: 14 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  address: { flex: 1, flexDirection: "row", gap: 10, alignItems: "flex-start", minHeight: 44 },
  addressLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  addressTitle: { fontSize: 17, color: c.text },
  addressLine: { fontSize: 14, color: c.muted, marginTop: 1 },
  iconBtn: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  dot: {
    position: "absolute",
    top: 4,
    right: 4,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 4,
    backgroundColor: c.error,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: c.surface,
  },
  dotText: { color: "#FFFFFF", fontSize: 10.5, lineHeight: 13 },
  hello: { fontSize: 27, lineHeight: 34, letterSpacing: -0.6, color: c.text },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.background,
  },
  searchText: { flex: 1, fontSize: 16, color: c.muted },
  skelLine: { width: 160, height: 24, borderRadius: 12 },
  skelSearch: { height: 54, borderRadius: 12 },
  section: { paddingHorizontal: 20, paddingTop: 26, gap: 14 },
  sectionTight: { paddingTop: 28, paddingBottom: 6, gap: 14 },
  padded: { paddingHorizontal: 20 },
  rail: { paddingHorizontal: 20, gap: 14, paddingBottom: 18 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: GAP },
  catTile: { alignItems: "center", gap: 8, paddingBottom: 6 },
  catArt: {
    alignSelf: "stretch",
    borderRadius: 18,
    backgroundColor: c.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  catName: { fontSize: 14.5, lineHeight: 19, color: c.text, textAlign: "center" },
  pressed: { opacity: 0.8 },
  urgent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E8DFD2",
    backgroundColor: c.warm,
  },
  urgentIcon: { backgroundColor: c.surface },
  urgentTitle: { fontSize: 17, color: c.text },
  urgentBody: { fontSize: 15, lineHeight: 22, color: c.muted, marginTop: 2 },
  card: {
    gap: 8,
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  cardRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 10, justifyContent: "space-between" },
  cardTitle: { flexShrink: 1, fontSize: 17, lineHeight: 23, color: c.text },
  cardMeta: { fontSize: 15, lineHeight: 22, color: c.muted },
  warmBand: { backgroundColor: c.warm, marginTop: 18 },
  priceNote: { fontSize: 13.5, lineHeight: 20, color: c.muted, textAlign: "center", marginTop: 4 },
  retry: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
