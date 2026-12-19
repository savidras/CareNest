import { useEffect } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { useTranslation } from "@carenest/i18n";
import { api } from "@carenest/api-client";
import {
  endpoints,
  Session,
  type Endpoint,
  type RequestOptions,
  type z,
} from "@carenest/shared";
import { saveSession, useSession } from "./api-runtime";

export function useApiQuery<R extends z.ZodType, S extends z.ZodType>(
  endpoint: Endpoint<R, S>,
  input: z.input<R>,
  options?: Omit<
    UseQueryOptions<z.output<S>>,
    "queryKey" | "queryFn" | "enabled"
  > & { enabled?: boolean },
) {
  const { i18n } = useTranslation();
  const signedIn = useSession((state) => !!state.session);
  return useQuery({
    ...options,
    queryKey: ["api", endpoint.key, input, i18n.language, signedIn],
    queryFn: ({ signal }) => api.request(endpoint, input, { signal }),
    enabled: (options?.enabled ?? true) && (!endpoint.auth || signedIn),
    networkMode: "online",
    retry: false,
  });
}
export function useApiMutation<R extends z.ZodType, S extends z.ZodType>(
  endpoint: Endpoint<R, S>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    // Execute immediately while offline so the client returns OFFLINE and forms retain their input.
    networkMode: "always",
    retry: false,
    mutationFn: ({
      input,
      options,
    }: {
      input: z.input<R>;
      options?: RequestOptions;
    }) => api.request(endpoint, input, options),
    onSuccess: async (result) => {
      if (["auth.verifyOtp", "auth.refresh"].includes(endpoint.key)) {
        await saveSession(Session.parse(result));
        if (endpoint.key === "auth.verifyOtp") queryClient.clear();
      }
      if (endpoint.key === "auth.logout") {
        await saveSession(null);
        queryClient.clear();
      }
      await queryClient.invalidateQueries({ queryKey: ["api"] });
    },
  });
}
export const useHomeFeed = (addressId?: string) =>
  useApiQuery(endpoints.home.get, addressId ? { addressId } : undefined);
export const useFamily = () => useApiQuery(endpoints.family.list, undefined);
export const useService = (id: string) =>
  useApiQuery(endpoints.services.get, { id });
export const useBookings = (tab: "upcoming" | "past" | "cancelled") =>
  useApiQuery(endpoints.bookings.list, { tab });
export function useBooking(id: string) {
  const queryClient = useQueryClient();
  const signedIn = useSession((state) => !!state.session);
  const result = useApiQuery(
    endpoints.bookings.get,
    { id },
    {
      refetchInterval: (query) => {
        const status = query.state.data?.status;
        return status &&
          ["completed", "cancelled", "expired", "approval_declined"].includes(
            status,
          )
          ? false
          : 30000;
      },
    },
  );
  useEffect(() => {
    if (!signedIn) return;
    try {
      return api.bookings.events(
        id,
        () => {
          void queryClient.invalidateQueries({ queryKey: ["api"] });
        },
        {
          onError: () => {
            /* Polling remains active if streaming is unavailable. */
          },
        },
      );
    } catch {
      return;
    }
  }, [id, signedIn, queryClient]);
  return result;
}
