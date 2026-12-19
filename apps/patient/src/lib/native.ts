/**
 * Native features that need a rebuilt dev client. Expo Router loads every screen at startup, so
 * importing these packages at the top of a screen would crash the whole app on an older build.
 * They are checked first and imported only when used.
 */
import { Platform, Share } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type {
  DocumentPickerOptions,
  DocumentPickerResult,
} from "expo-document-picker";

const available = (name: string) =>
  Platform.OS === "web" || requireOptionalNativeModule(name) != null;

export const canPickDocuments = available("ExpoDocumentPicker");

export async function pickDocument(
  options: DocumentPickerOptions,
): Promise<DocumentPickerResult | null> {
  if (!canPickDocuments) return null;
  const picker = await import("expo-document-picker");
  return picker.getDocumentAsync(options);
}

/** Copies text; on a build without the clipboard module, opens the share sheet instead. */
export async function copyText(text: string): Promise<"copied" | "shared"> {
  if (available("ExpoClipboard")) {
    const clipboard = await import("expo-clipboard");
    await clipboard.setStringAsync(text);
    return "copied";
  }
  await Share.share({ message: text });
  return "shared";
}

export const canUseLocation = available("ExpoLocation");

export type Position = { lat: number; lng: number };

/** One location fix, or why there isn't one. Gives up after 15 s instead of spinning forever without GPS. */
export async function currentPosition(): Promise<
  Position | "denied" | "off" | "unavailable"
> {
  if (!canUseLocation) return "unavailable";
  const Location = await import("expo-location");
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return "denied";
  if (Platform.OS !== "web" && !(await Location.hasServicesEnabledAsync()))
    return "off";
  const fix = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 15000)),
  ]);
  const position = fix ?? (await Location.getLastKnownPositionAsync());
  if (!position) return "unavailable";
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}

/** The address at a position, from the phone's own geocoder (Apple or Google). Null when it has none. */
export async function addressAt(position: Position) {
  if (!canUseLocation || Platform.OS === "web") return null;
  try {
    const Location = await import("expo-location");
    const [place] = await Location.reverseGeocodeAsync({
      latitude: position.lat,
      longitude: position.lng,
    });
    if (!place) return null;
    const street = [place.streetNumber, place.street].filter(Boolean).join(" ");
    const area =
      place.district ?? place.subregion ?? place.street ?? place.name ?? "";
    return {
      line1: street !== area ? street : "",
      area,
      city: place.city ?? place.subregion ?? "",
      pinCode: (place.postalCode ?? "").replace(/\D/g, "").slice(0, 6),
      state: place.region ?? "",
    };
  } catch {
    return null;
  }
}

/** Asks for notification permission. False when refused, or when this build or platform has no notifications. */
export async function askNotifications() {
  if (!available("ExpoNotificationPermissionsModule")) return false;
  try {
    const Notifications = await import("expo-notifications");
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
