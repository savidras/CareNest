/** Change time (46). */
import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTranslation } from "@carenest/i18n";
import { ApiError } from "@carenest/api-client";
import { endpoints } from "@carenest/shared";
import { Btn, Footer, HeaderBar, Loading, Note, Screen } from "@/components/kit";
import { SlotPicker, type ChosenWindow } from "@/components/slots";
import { useApiMutation, useBooking } from "@/lib/api-hooks";

export default function Reschedule() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = useBooking(String(id));
  const reschedule = useApiMutation(endpoints.bookings.reschedule);
  const [window, setWindow] = useState<ChosenWindow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const data = booking.data;

  return (
    <Screen
      header={<HeaderBar title={t("visit.changeTimeTitle")} />}
      footer={
        <Footer>
          <Btn
            testID="reschedule-confirm"
            title={t("visit.confirmTime")}
            disabled={!window || window.id === data?.window.id}
            loading={reschedule.isPending}
            onPress={() =>
              window &&
              reschedule.mutate(
                { input: { id: String(id), body: { windowId: window.id } } },
                {
                  onSuccess: () => router.back(),
                  onError: (cause) => setError(cause instanceof ApiError ? cause.message : t("common.error")),
                },
              )
            }
          />
        </Footer>
      }
    >
      {!data ? (
        <Loading />
      ) : (
        <SlotPicker
          addressId={data.address.id}
          serviceIds={data.services.map((value) => value.serviceId)}
          value={window}
          onChange={setWindow}
        />
      )}
      {!!error && <Note tone="error">{error}</Note>}
    </Screen>
  );
}
