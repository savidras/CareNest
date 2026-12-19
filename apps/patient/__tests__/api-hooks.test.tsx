import { type PropsWithChildren } from "react";
import { act, renderHook, waitFor } from "@testing-library/react-native";
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import {
  api,
  configureApi,
  createPatientApi,
  createPatientMockApi,
} from "@carenest/api-client";
import { endpoints, type Session } from "@carenest/shared";
import { useApiMutation, useHomeFeed } from "@/lib/api-hooks";

jest.mock("@carenest/i18n", () => ({
  useTranslation: () => ({ i18n: { language: "en" } }),
}));
jest.mock("@/lib/api-runtime", () => ({
  useSession: (select: (state: { session: object }) => unknown) =>
    select({ session: {} }),
  saveSession: jest.fn(),
}));

let queryClient: QueryClient;
let online: boolean;
let session: Session;

function Wrapper({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
beforeEach(async () => {
  online = true;
  onlineManager.setOnline(true);
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const mock = createPatientMockApi({ delay: false, isOnline: () => online });
  configureApi(mock);
  const client = createPatientApi(mock);
  await client.auth.sendOtp({ phone: "+919876543210" });
  session = await client.auth.verifyOtp({
    phone: "+919876543210",
    code: "123456",
  });
});
afterEach(() => {
  queryClient.clear();
  onlineManager.setOnline(true);
});

test("offline mutations fail immediately without changing the form input or creating a booking", async () => {
  const { result, unmount } = await renderHook(
    () => useApiMutation(endpoints.bookings.create),
    { wrapper: Wrapper },
  );
  const input = {
    items: [{ serviceId: "svc_nurse_1h", quantity: 1, preferenceId: "any" }],
    patientId: "pat_rajesh",
    addressId: "adr_home",
    windowId: "win_2026-12-18_1030",
    healthCheck: {
      redFlagsPresent: false,
      allergiesConfirmed: true,
      medicinesConfirmed: true,
    },
    acceptedTerms: true as const,
    patientPermissionConfirmed: true as const,
  };
  const original = JSON.stringify(input);
  online = false;
  await act(async () => {
    onlineManager.setOnline(false);
    await expect(result.current.mutateAsync({ input })).rejects.toMatchObject({
      code: "OFFLINE",
    });
  });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.isPaused).toBe(false);
  expect(JSON.stringify(input)).toBe(original);
  online = true;
  expect((await api.bookings.list({ tab: "upcoming" })).items).toHaveLength(1);
  await unmount();
});

test("queries retain cached data and pause a refetch while the device is offline", async () => {
  const { result, unmount } = await renderHook(
    () => {
      const { data, isSuccess, fetchStatus, refetch } = useHomeFeed();
      return { data, isSuccess, fetchStatus, refetch };
    },
    { wrapper: Wrapper },
  );
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  const cached = result.current.data;
  await act(async () => {
    online = false;
    onlineManager.setOnline(false);
    void result.current.refetch();
  });
  await waitFor(() => expect(result.current.fetchStatus).toBe("paused"));
  expect(result.current.data).toBe(cached);
  expect(result.current.data?.greetingName).toBe("Ananya");
  await unmount();
});

test("logout clears cached private data and removes the saved session", async () => {
  const { saveSession } = jest.requireMock("@/lib/api-runtime") as {
    saveSession: jest.Mock;
  };
  queryClient.setQueryData(
    ["api", "family.list"],
    [{ fullName: "Private fixture" }],
  );
  const { result, unmount } = await renderHook(
    () => useApiMutation(endpoints.auth.logout),
    { wrapper: Wrapper },
  );
  await act(async () => {
    await result.current.mutateAsync({
      input: { refreshToken: session.refreshToken },
    });
  });
  expect(saveSession).toHaveBeenCalledWith(null);
  expect(queryClient.getQueryData(["api", "family.list"])).toBeUndefined();
  await unmount();
});
