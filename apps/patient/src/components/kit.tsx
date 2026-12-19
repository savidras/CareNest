/**
 * CareNest screen kit: the building blocks every screen in the marketplace design uses
 * (header bar, sticky footer, buttons, fields, notes, rows, badges, choices, sheets).
 * Line icons are Lucide, matching the design; service artwork comes from <CareIcon>.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { onlineManager } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  FileText,
  Info,
  Phone,
  PhoneCall,
  ShieldCheck,
  TriangleAlert,
  WifiOff,
  type LucideProps,
} from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { CareText, useCareFonts } from "./care-text";
import { careIconSources, type CareIconName } from "./care-icon-sources";

export type IconType = ComponentType<LucideProps>;
const c = theme.colors;
export const MAX_WIDTH = 600;

/* ───────────────────────── Layout ───────────────────────── */

export function HeaderBar({
  title,
  back = true,
  onBack,
  step,
  right,
  close,
}: {
  title?: string;
  back?: boolean;
  onBack?: () => void;
  step?: string;
  right?: ReactNode;
  close?: IconType;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const BackIcon = close ?? ChevronLeft;
  return (
    <View style={styles.header}>
      <View style={styles.headerInner}>
        {back && (
          <Pressable
            testID="header-back"
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            hitSlop={8}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace("/")))}
            style={styles.headerBack}
          >
            <BackIcon size={24} color={c.text} strokeWidth={2} />
          </Pressable>
        )}
        {!!title && (
          <CareText
            weight="semibold"
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.headerTitle, !back && { marginLeft: 6 }]}
          >
            {title}
          </CareText>
        )}
        <View style={styles.headerRight}>
          {!!step && <CareText style={styles.step}>{step}</CareText>}
          {right}
        </View>
      </View>
    </View>
  );
}

/** "You're offline" bar (65). Shown at the top of every screen while the phone has no connection. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const [online, setOnline] = useState(onlineManager.isOnline());
  useEffect(() => onlineManager.subscribe(setOnline), []);
  if (online) return null;
  return (
    <View accessibilityRole="alert" style={styles.offline}>
      <WifiOff size={18} color="#FFFFFF" strokeWidth={1.9} />
      <CareText weight="semibold" style={styles.offlineText}>
        {t("common.offline")}
      </CareText>
    </View>
  );
}

/** Full screen: header, scrolling body on the light-grey canvas, and an optional sticky footer. */
export function Screen({
  header,
  footer,
  children,
  scroll = true,
  contentStyle,
  banner,
  testID,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  banner?: ReactNode;
  testID?: string;
}) {
  return (
    <SafeAreaView testID={testID} style={styles.screen} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />
      <OfflineBanner />
      {banner}
      {header}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, contentStyle]}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.content, contentStyle]}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Footer({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 4 }]}>
      <View style={[styles.footerInner, style]}>{children}</View>
    </View>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <CareText weight="bold" accessibilityRole="header" style={[styles.title, style]}>
      {children}
    </CareText>
  );
}

export function Lead({ children }: { children: ReactNode }) {
  return <CareText style={styles.lead}>{children}</CareText>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <CareText weight="bold" accessibilityRole="header" style={styles.sectionTitle}>
      {children}
    </CareText>
  );
}

/* ───────────────────────── Buttons ───────────────────────── */

type ButtonKind = "primary" | "outline" | "danger" | "link" | "dangerLink";
export function Btn({
  title,
  kind = "primary",
  icon: Icon,
  loading,
  disabled,
  style,
  compact,
  ...props
}: Omit<PressableProps, "style"> & {
  title: string;
  kind?: ButtonKind;
  icon?: IconType;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fonts = useCareFonts();
  const inactive = !!disabled || !!loading;
  const color =
    kind === "primary" || kind === "danger"
      ? inactive && !loading
        ? c.onDisabled
        : "#FFFFFF"
      : kind === "dangerLink"
        ? c.error
        : c.primary;
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.btn,
        compact && styles.btnCompact,
        kind === "primary" && styles.btnPrimary,
        kind === "danger" && styles.btnDanger,
        kind === "outline" && styles.btnOutline,
        (kind === "link" || kind === "dangerLink") && styles.btnLink,
        (kind === "primary" || kind === "danger") && inactive && !loading && styles.btnDisabled,
        pressed && (kind === "primary" ? { backgroundColor: c.primaryPressed } : { opacity: 0.7 }),
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        Icon && <Icon size={20} color={color} strokeWidth={2} />
      )}
      <CareText
        style={[
          styles.btnText,
          { color, fontFamily: fonts.semibold },
          compact && { fontSize: 15 },
        ]}
      >
        {title}
      </CareText>
    </Pressable>
  );
}

/* ───────────────────────── Fields ───────────────────────── */

export function Field({
  label,
  optional,
  hint,
  error,
  right,
  style,
  ...props
}: TextInputProps & {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  right?: ReactNode;
}) {
  const { t } = useTranslation();
  const fonts = useCareFonts();
  return (
    <View style={styles.field}>
      <CareText weight="semibold" style={styles.fieldLabel}>
        {label}
        {optional && <CareText style={styles.optional}> ({t("common.optional")})</CareText>}
      </CareText>
      <View style={[styles.inputWrap, !!error && { borderColor: c.error }, props.editable === false && styles.inputReadOnly]}>
        <TextInput
          placeholderTextColor={c.faint}
          accessibilityLabel={label}
          {...props}
          style={[styles.input, { fontFamily: fonts.regular }, style]}
        />
        {right}
      </View>
      {!!hint && !error && <CareText style={styles.hint}>{hint}</CareText>}
      {!!error && (
        <View style={styles.errorRow} accessibilityRole="alert">
          <CircleAlert size={18} color={c.error} />
          <CareText style={styles.errorText}>{error}</CareText>
        </View>
      )}
    </View>
  );
}

/* ───────────────────────── Notes & banners ───────────────────────── */

type Tone = "info" | "success" | "warning" | "error" | "note" | "warm";
const toneStyles: Record<Tone, { bg: string; fg: string; Icon: IconType }> = {
  info: { bg: c.infoSurface, fg: c.primary, Icon: Info },
  success: { bg: c.successSurface, fg: c.success, Icon: CircleCheck },
  warning: { bg: c.warningSurface, fg: c.warning, Icon: TriangleAlert },
  error: { bg: c.errorSurface, fg: c.error, Icon: TriangleAlert },
  note: { bg: c.noteSurface, fg: c.note, Icon: FileText },
  warm: { bg: c.warm, fg: c.warning, Icon: Info },
};

export function Note({
  tone = "info",
  title,
  children,
  icon,
  style,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  icon?: IconType;
  style?: StyleProp<ViewStyle>;
}) {
  const t = toneStyles[tone];
  const Icon = icon ?? t.Icon;
  return (
    <View
      accessibilityRole={tone === "error" ? "alert" : undefined}
      style={[styles.note, { backgroundColor: t.bg }, style]}
    >
      <Icon size={24} color={t.fg} strokeWidth={1.8} />
      <View style={styles.flex}>
        {!!title && (
          <CareText weight="bold" style={styles.noteTitle}>
            {title}
          </CareText>
        )}
        {typeof children === "string" ? (
          <CareText style={styles.noteBody}>{children}</CareText>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

/** "Simulated: no SMS is sent" style dashed chip. */
export function DemoChip({ label }: { label: string }) {
  return (
    <View style={styles.demoChip}>
      <Info size={16} color={c.text} />
      <CareText weight="semibold" style={styles.demoChipText}>
        {label}
      </CareText>
    </View>
  );
}

export function EmergencyBar() {
  const { t } = useTranslation();
  return (
    <View style={styles.emergency}>
      <PhoneCall size={20} color={c.text} strokeWidth={1.8} />
      <CareText weight="semibold" style={styles.emergencyText}>
        {t("welcome.emergency")}
      </CareText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("welcome.callEmergency")}
        onPress={() => void Linking.openURL("tel:112")}
        style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.8 }]}
      >
        <Phone size={18} color="#FFFFFF" />
        <CareText weight="semibold" style={styles.callText}>
          {t("welcome.call")}
        </CareText>
      </Pressable>
    </View>
  );
}

/* ───────────────────────── Badges ───────────────────────── */

export function Badge({
  label,
  tone = "info",
  icon: Icon,
}: {
  label: string;
  tone?: "info" | "success" | "warning" | "note" | "neutral" | "error";
  icon?: IconType;
}) {
  const map = {
    info: [c.selected, c.primary],
    success: [c.successSurface, c.success],
    warning: [c.warningSurface, c.warning],
    note: [c.noteSurface, c.note],
    neutral: ["#EEF1F3", c.muted],
    error: [c.errorSurface, c.error],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {Icon && <Icon size={14} color={fg} strokeWidth={2} />}
      <CareText weight="semibold" style={[styles.badgeText, { color: fg }]}>
        {label}
      </CareText>
    </View>
  );
}

export function OrderBadge({ order }: { order: "none" | "doctors_order" | "doctors_order_and_approval" }) {
  const { t } = useTranslation();
  if (order === "none") return null;
  return order === "doctors_order" ? (
    <Badge tone="note" icon={FileText} label={t("catalogue.order.doctors_order")} />
  ) : (
    <Badge tone="warning" icon={ShieldCheck} label={t("catalogue.order.doctors_order_and_approval")} />
  );
}

/* ───────────────────────── Artwork ───────────────────────── */

export function CareIcon({
  name,
  size = 56,
  tile = true,
  style,
}: {
  name?: string | null;
  size?: number;
  tile?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const source =
    careIconSources[(name ?? "") as CareIconName] ?? careIconSources["nurse-cap"];
  return (
    <View
      style={[
        { width: size, height: size, borderRadius: size * 0.26 },
        tile && styles.tile,
        style,
      ]}
      accessible={false}
    >
      <Image source={source} style={{ width: size, height: size }} resizeMode="contain" />
    </View>
  );
}

export function Avatar({ name, size = 52 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <CareText weight="semibold" style={{ fontSize: size * 0.34, color: c.muted }}>
        {initials}
      </CareText>
    </View>
  );
}

export function IconCircle({ icon: Icon, tone = "info", size = 52 }: { icon: IconType; tone?: Tone; size?: number }) {
  const t = toneStyles[tone];
  return (
    <View style={[styles.iconCircle, { width: size, height: size, borderRadius: size / 2, backgroundColor: t.bg }]}>
      <Icon size={size * 0.46} color={t.fg} strokeWidth={1.8} />
    </View>
  );
}

/* ───────────────────────── Lists ───────────────────────── */

export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.group, style]}>{children}</View>;
}

export function Row({
  title,
  subtitle,
  left,
  right,
  onPress,
  chevron = !!onPress,
  danger,
  first,
  testID,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string | null;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  danger?: boolean;
  first?: boolean;
  testID?: string;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.rowDivider, pressed && styles.pressed]}
    >
      {left}
      <View style={styles.flex}>
        <CareText weight="semibold" style={[styles.rowTitle, danger && { color: c.error }]}>
          {title}
        </CareText>
        {!!subtitle && <CareText style={styles.rowSubtitle}>{subtitle}</CareText>}
      </View>
      {right}
      {chevron && <ChevronRight size={22} color={c.muted} />}
    </Pressable>
  );
}

export function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <View style={styles.kv}>
      {rows.map(([key, value]) => (
        <View key={key} style={styles.kvRow}>
          <CareText style={styles.kvKey}>{key}</CareText>
          {typeof value === "string" ? <CareText style={styles.kvValue}>{value}</CareText> : <View style={styles.flex}>{value}</View>}
        </View>
      ))}
    </View>
  );
}

/* ───────────────────────── Choices ───────────────────────── */

export function Checkbox({
  checked,
  onChange,
  children,
  testID,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={styles.choice}
    >
      <View style={[styles.checkbox, checked && styles.checkboxOn]}>
        {checked && <Check size={18} color="#FFFFFF" strokeWidth={3} />}
      </View>
      <View style={styles.flex}>{typeof children === "string" ? <CareText style={styles.choiceText}>{children}</CareText> : children}</View>
    </Pressable>
  );
}

export function Radio({
  selected,
  onPress,
  label,
  right,
  testID,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
  right?: ReactNode;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={styles.choice}
    >
      <View style={[styles.radio, selected && { borderColor: c.primary }]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <CareText style={[styles.choiceText, styles.flex]}>{label}</CareText>
      {right}
    </Pressable>
  );
}

export function Pill({
  label,
  selected,
  onPress,
  disabled,
  icon: Icon,
  testID,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  icon?: IconType;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        selected && styles.pillOn,
        disabled && styles.pillDisabled,
        pressed && styles.pressed,
        style,
      ]}
    >
      {selected && Icon && <Icon size={20} color={c.primary} strokeWidth={2.2} />}
      <CareText
        weight="semibold"
        style={[styles.pillText, selected && { color: c.primary }, disabled && { color: c.faint }]}
      >
        {label}
      </CareText>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.segmented}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentOn]}
          >
            <CareText weight={selected ? "semibold" : "regular"} style={[styles.segmentText, selected && { color: c.text }]}>
              {option.label}
            </CareText>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ───────────────────────── Sheet ───────────────────────── */

export function Sheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* A Modal sits outside the screen's own keyboard handling, so the sheet lifts itself above the keyboard. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.grabber} />
          {!!title && (
            <CareText weight="bold" accessibilityRole="header" style={styles.sheetTitle}>
              {title}
            </CareText>
          )}
          <ScrollView
            style={styles.sheetBody}
            contentContainerStyle={styles.sheetContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/* ───────────────────────── Misc ───────────────────────── */

export function Loading() {
  const { t } = useTranslation();
  return <ActivityIndicator color={c.primary} accessibilityLabel={t("common.loading")} style={{ marginTop: 40 }} />;
}

export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.skeleton, style]} />;
}

export function useToggle(initial = false) {
  const [value, set] = useState(initial);
  return [value, () => set((v) => !v), set] as const;
}

export const kit = { colors: c };

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: c.background },
  offline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: c.text,
  },
  offlineText: { color: "#FFFFFF", fontSize: 14.5 },
  header: {
    backgroundColor: c.surface,
    borderBottomWidth: 1,
    borderBottomColor: c.border,
  },
  headerInner: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
  },
  headerBack: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, fontSize: 19, color: c.text, marginLeft: 2 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 4, paddingRight: 12 },
  step: { fontSize: 15, color: c.muted },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    gap: 16,
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
  },
  footer: {
    backgroundColor: c.surface,
    borderTopWidth: 1,
    borderTopColor: c.border,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  footerInner: { width: "100%", maxWidth: MAX_WIDTH - 40, alignSelf: "center", gap: 8 },
  title: { fontSize: 26, lineHeight: 33, letterSpacing: -0.6, color: c.text },
  lead: { fontSize: 16, lineHeight: 24, color: c.muted, marginTop: -10 },
  sectionTitle: { fontSize: 20, lineHeight: 27, letterSpacing: -0.3, color: c.text },
  btn: {
    minHeight: 52,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  btnCompact: { minHeight: 44, paddingHorizontal: 14 },
  btnPrimary: { backgroundColor: c.primary },
  btnDanger: { backgroundColor: c.error },
  btnDisabled: { backgroundColor: c.disabled },
  btnOutline: { backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.control },
  btnLink: { justifyContent: "flex-start", paddingHorizontal: 6, minHeight: 44 },
  btnText: { fontSize: 17 },
  field: { gap: 8 },
  fieldLabel: { fontSize: 16, color: c.text },
  optional: { fontSize: 14, color: c.muted },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: c.control,
    borderRadius: 12,
    backgroundColor: c.surface,
    paddingRight: 10,
  },
  inputReadOnly: { borderColor: c.border, borderWidth: 1 },
  input: { flex: 1, minHeight: 52, fontSize: 17, color: c.text, paddingHorizontal: 14 },
  hint: { fontSize: 14, lineHeight: 20, color: c.muted },
  errorRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  errorText: { flex: 1, fontSize: 15, lineHeight: 21, color: c.error },
  note: { flexDirection: "row", gap: 14, padding: 16, borderRadius: 14, alignItems: "flex-start" },
  noteTitle: { fontSize: 16, lineHeight: 22, color: c.text },
  noteBody: { fontSize: 15.5, lineHeight: 23, color: c.text },
  demoChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: c.control,
  },
  demoChipText: { fontSize: 13, color: c.text },
  emergency: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    paddingLeft: 16,
    borderRadius: 14,
    backgroundColor: c.errorSurface,
  },
  emergencyText: { flex: 1, fontSize: 16, color: c.error },
  callBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: c.error,
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  callText: { color: "#FFFFFF", fontSize: 16 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  badgeText: { fontSize: 13, lineHeight: 18 },
  tile: { backgroundColor: c.tile, overflow: "hidden" },
  avatar: { backgroundColor: "#E9EEF1", alignItems: "center", justifyContent: "center" },
  iconCircle: { alignItems: "center", justifyContent: "center" },
  group: {
    backgroundColor: c.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 16, minHeight: 60 },
  rowDivider: { borderTopWidth: 1, borderTopColor: c.border },
  rowTitle: { fontSize: 16.5, lineHeight: 23, color: c.text },
  rowSubtitle: { fontSize: 14.5, lineHeight: 21, color: c.muted, marginTop: 2 },
  pressed: { backgroundColor: "#F2F5F6" },
  kv: { gap: 10 },
  kvRow: { flexDirection: "row", gap: 16 },
  kvKey: { width: 104, fontSize: 15.5, lineHeight: 22, color: c.muted },
  kvValue: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
  choice: { flexDirection: "row", alignItems: "flex-start", gap: 14, minHeight: 44, paddingVertical: 6 },
  choiceText: { fontSize: 16, lineHeight: 23, color: c.text, paddingTop: 1 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.surface,
  },
  checkboxOn: { backgroundColor: c.primary, borderColor: c.primary },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: c.primary },
  pill: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: c.control,
    backgroundColor: c.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  pillOn: { backgroundColor: c.selected, borderColor: c.primary },
  pillDisabled: { backgroundColor: "#EEF2F4", borderColor: c.border },
  pillText: { fontSize: 16, color: c.text },
  segmented: { flexDirection: "row", backgroundColor: "#E7ECEE", borderRadius: 12, padding: 4 },
  segment: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 9 },
  segmentOn: {
    backgroundColor: c.surface,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segmentText: { fontSize: 16, color: c.muted },
  scrim: { flex: 1, backgroundColor: "rgba(13,24,33,0.45)" },
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 12,
    maxHeight: "90%",
  },
  sheetBody: { flexGrow: 0 },
  sheetContent: { gap: 12 },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: c.border, marginBottom: 6 },
  sheetTitle: { fontSize: 21, color: c.text },
  skeleton: { backgroundColor: "#E9EEF0", borderRadius: 14 },
});
