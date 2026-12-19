import { Linking } from "react-native";
import { endpoints } from "@carenest/shared";
import { useApiQuery } from "./api-hooks";

/** The care team's phone and hours (public), plus a one-tap call. */
export function useCareTeam() {
  const support = useApiQuery(endpoints.support.get, undefined, { staleTime: 60 * 60 * 1000 });
  return {
    support: support.data,
    call: () => {
      if (support.data) void Linking.openURL(`tel:${support.data.careTeamPhone}`);
    },
  };
}
