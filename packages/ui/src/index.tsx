import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type ViewProps,
  type StyleProp,
  type TextStyle,
} from "react-native";
import type { ReactNode } from "react";
import { theme } from "./theme";

export { theme } from "./theme";

export type ButtonProps = PressableProps & {
  title: string;
  loading?: boolean;
  appearance?: "primary" | "outline";
  icon?: ReactNode;
  textStyle?: StyleProp<TextStyle>;
};

export function Button({
  title,
  loading = false,
  disabled,
  style,
  accessibilityState,
  appearance = "primary",
  icon,
  textStyle,
  ...props
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{
        ...accessibilityState,
        disabled: !!inactive,
        busy: loading,
      }}
      disabled={inactive}
      style={(state) => [
        styles.button,
        appearance === "outline" && styles.outlineButton,
        (inactive || state.pressed) && styles.dimmed,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={
            appearance === "outline"
              ? theme.colors.primary
              : theme.colors.onPrimary
          }
        />
      ) : (
        icon
      )}
      <Text
        style={[
          styles.buttonText,
          appearance === "outline" && styles.outlineButtonText,
          textStyle,
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export type TextFieldProps = TextInputProps & { label: string; error?: string };

export function TextField({
  label,
  error,
  style,
  accessibilityLabel,
  ...props
}: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={accessibilityLabel ?? label}
        style={[styles.input, error ? styles.inputError : undefined, style]}
      />
      {error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function Card({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.card, style]} />;
}

export type ChipProps = Omit<PressableProps, "children"> & {
  label: string;
  selected?: boolean;
};

export function Chip({
  label,
  selected = false,
  style,
  accessibilityState,
  disabled,
  ...props
}: ChipProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{
        ...accessibilityState,
        selected,
        disabled: !!disabled,
      }}
      style={(state) => [
        styles.chip,
        selected && styles.selectedChip,
        (disabled || state.pressed) && styles.dimmed,
        typeof style === "function" ? style(state) : style,
      ]}
    >
      <Text style={selected ? styles.buttonText : styles.label}>{label}</Text>
    </Pressable>
  );
}

export type BannerProps = ViewProps & {
  message: string;
  tone?: "info" | "error";
};

export function Banner({
  message,
  tone = "info",
  style,
  children,
  ...props
}: BannerProps) {
  return (
    <View
      {...props}
      accessibilityRole={tone === "error" ? "alert" : undefined}
      style={[styles.banner, style]}
    >
      <Text style={tone === "error" ? styles.error : styles.label}>
        {message}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  buttonText: {
    color: theme.colors.onPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: "600",
    fontFamily: theme.fontFamily.semibold,
  },
  outlineButton: {
    backgroundColor: theme.colors.surface,
    borderColor: "#82949F",
    borderWidth: 1.5,
  },
  outlineButtonText: { color: theme.colors.primary },
  dimmed: { opacity: 0.55 },
  field: { gap: 8 },
  label: { color: theme.colors.text, fontSize: theme.fontSize.md },
  input: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    minHeight: 48,
    padding: 12,
    color: theme.colors.text,
    fontSize: theme.fontSize.md,
    backgroundColor: theme.colors.surface,
  },
  inputError: { borderColor: theme.colors.error },
  error: { color: theme.colors.error, fontSize: theme.fontSize.sm },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  chip: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.pill,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedChip: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  banner: {
    backgroundColor: theme.colors.subtle,
    padding: theme.spacing.lg,
    borderRadius: theme.radius.md,
    gap: 8,
  },
});
