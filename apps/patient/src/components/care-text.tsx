import { StyleSheet, Text, type TextProps } from "react-native";
import { create } from "zustand";
import { useTranslation } from "@carenest/i18n";
import type { Preferences } from "@carenest/shared";

export function useCareFonts() {
  const { i18n } = useTranslation();
  const prefix = i18n.language.startsWith("hi") ? "CareHindi" : "CareSans";
  return {
    regular: prefix,
    semibold: `${prefix}SemiBold`,
    bold: `${prefix}Bold`,
  };
}

/** The in-app text size (61), on top of the phone's own text size setting. */
export const TEXT_SCALE: Record<Preferences["textSize"], number> = { default: 1, large: 1.15, larger: 1.3 };
export const useTextSize = create<{ size: Preferences["textSize"] }>(() => ({ size: "default" }));

export function CareText({
  weight = "regular",
  style,
  ...props
}: TextProps & { weight?: "regular" | "semibold" | "bold" }) {
  const fonts = useCareFonts();
  const scale = TEXT_SCALE[useTextSize((state) => state.size)];
  const flat = scale === 1 ? null : StyleSheet.flatten(style);
  const scaled =
    flat && (flat.fontSize || flat.lineHeight)
      ? {
          ...(flat.fontSize ? { fontSize: flat.fontSize * scale } : null),
          ...(flat.lineHeight ? { lineHeight: flat.lineHeight * scale } : null),
        }
      : null;
  return <Text {...props} style={[{ fontFamily: fonts[weight] }, style, scaled]} />;
}
