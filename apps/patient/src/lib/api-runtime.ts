import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { Session, type Session as SessionData } from "@carenest/shared";
import {
  configureApi,
  createHttpApi,
  createPatientMockApi,
  parseApiAreas,
  splitApi,
  type ApiArea,
} from "@carenest/api-client";
import { i18n } from "@carenest/i18n";

export const demoMode = process.env.EXPO_PUBLIC_DEMO === "1";
/**
 * Which areas talk to the real server, e.g. EXPO_PUBLIC_REAL_APIS="auth,catalogue"; the rest use the mock.
 * The older EXPO_PUBLIC_API_MODE="http" still means every area.
 */
export const realAreas = parseApiAreas(
  process.env.EXPO_PUBLIC_API_MODE === "http"
    ? "all"
    : process.env.EXPO_PUBLIC_REAL_APIS,
);
export const isReal = (area: ApiArea) => realAreas.includes(area);
export const useSession = create<{ session: SessionData | null }>(() => ({
  session: null,
}));
let online = true;
export const setApiOnline = (value: boolean) => {
  online = value;
};
const environment = {
  isOnline: () => online,
  getLanguage: (): "en" | "hi" =>
    i18n.language.startsWith("hi") ? "hi" : "en",
};
export const mock = createPatientMockApi({
  ...environment,
  demo: demoMode,
  // With real sign-in, the mock areas accept the real session instead of their own.
  isSignedIn: isReal("auth")
    ? () => !!useSession.getState().session
    : undefined,
});
const sessionKey = "carenest.session";

export async function saveSession(session: SessionData | null) {
  const parsed = session ? Session.parse(session) : null;
  // Mock records and credentials deliberately reset on app restart.
  if (isReal("auth") && Platform.OS !== "web") {
    if (parsed)
      await SecureStore.setItemAsync(sessionKey, JSON.stringify(parsed));
    else await SecureStore.deleteItemAsync(sessionKey);
  }
  useSession.setState({ session: parsed });
}
export async function initializeApi(onUnauthenticated: () => void) {
  if (!realAreas.length) {
    configureApi(mock);
    return;
  }
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!baseUrl)
    throw new Error(
      "EXPO_PUBLIC_API_URL is required when EXPO_PUBLIC_REAL_APIS is set",
    );
  // These areas need a real signed-in user; a mock sign-in token means nothing to the server.
  const needsAuth = realAreas.filter((area) => ["people", "bookings", "payments", "records"].includes(area));
  if (needsAuth.length && !isReal("auth"))
    throw new Error(`EXPO_PUBLIC_REAL_APIS: add "auth" to use ${needsAuth.join(", ")} for real`);
  if (isReal("auth") && Platform.OS !== "web") {
    const stored = await SecureStore.getItemAsync(sessionKey);
    if (stored) {
      try {
        useSession.setState({ session: Session.parse(JSON.parse(stored)) });
      } catch {
        await SecureStore.deleteItemAsync(sessionKey);
      }
    }
  }
  const http = createHttpApi({
    ...environment,
    baseUrl,
    getAccessToken: () => useSession.getState().session?.accessToken ?? null,
    getRefreshToken: () => useSession.getState().session?.refreshToken ?? null,
    onSession: saveSession,
    onUnauthenticated,
  });
  configureApi(splitApi(http, mock, realAreas));
}
