/** Step 3 — date and arrival window (33/34); for hospital help, the trip details too (64). */
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Car, MapPin, Plus } from "lucide-react-native";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { endpoints, type TripDetails } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Checkbox, Field, Footer, HeaderBar, IconCircle, Note, Pill, Radio, Screen, Sheet } from "@/components/kit";
import { SlotPicker } from "@/components/slots";
import { useApiQuery } from "@/lib/api-hooks";
import { useBookingDraft } from "@/lib/booking";
import { useCart } from "@/lib/cart";

const c = theme.colors;
const MOBILITY: TripDetails["mobility"][] = ["walks", "walking_stick", "wheelchair"];

export default function ChooseTime() {
  const { t } = useTranslation();
  const router = useRouter();
  const draft = useBookingDraft();
  const serviceIds = useCart((state) => state.lines).map((line) => line.serviceId);
  const trip = useCart((state) => state.categorySlug === "hospital-help");
  const me = useApiQuery(endpoints.me.get, undefined);
  const addresses = useApiQuery(endpoints.addresses.list, undefined);
  const patient = useApiQuery(endpoints.family.get, { id: draft.patientId ?? "" }, { enabled: trip && !!draft.patientId });
  const addressId = draft.addressId ?? me.data?.defaultAddressId ?? addresses.data?.[0]?.id ?? null;
  const address = addresses.data?.find((value) => value.id === addressId);
  const [pickAddress, setPickAddress] = useState(false);
  const details = draft.trip;
  const tripReady = !trip || (!!details && details.hospital.trim().length >= 3);
  const name = patient.data?.relation === "self" ? null : patient.data?.fullName.split(" ")[0];

  useEffect(() => {
    if (addressId && addressId !== draft.addressId) draft.set({ addressId });
  }, [addressId]); // eslint-disable-line react-hooks/exhaustive-deps

  const setTrip = (patch: Partial<TripDetails>) =>
    draft.set({ trip: { hospital: "", mobility: "walks", returnHome: true, ...details, ...patch } });

  return (
    <Screen
      header={
        <HeaderBar title={trip ? t("book.tripTitle") : t("book.timeTitle")} step={t("book.step", { step: 3, total: 5 })} />
      }
      footer={
        <Footer>
          <Btn
            testID="book-time-continue"
            title={t("book.review")}
            disabled={!draft.window || !address || !tripReady}
            onPress={() => router.push("/book/review")}
          />
        </Footer>
      }
    >
      <View style={styles.card}>
        <IconCircle icon={MapPin} size={48} />
        <View style={styles.flex}>
          <CareText style={styles.small}>{trip ? t("book.pickupFrom") : t("area.visitAddress")}</CareText>
          <CareText style={styles.address}>
            {address ? (
              <>
                <CareText weight="bold">{t(`address.${address.label}`)}</CareText> · {address.oneLine}
              </>
            ) : (
              t("home.addAddress")
            )}
          </CareText>
        </View>
        <Btn kind="link" compact title={t("common.change")} onPress={() => setPickAddress(true)} />
      </View>

      {trip && (
        <>
          <Field
            testID="trip-hospital"
            label={t("book.hospital")}
            value={details?.hospital ?? ""}
            onChangeText={(hospital) => setTrip({ hospital })}
            hint={t("book.hospitalHint")}
          />
          <Field
            label={t("book.department")}
            optional
            value={details?.department ?? ""}
            onChangeText={(department) => setTrip({ department: department || undefined })}
          />
          <View style={styles.group} accessibilityRole="radiogroup">
            <CareText weight="semibold" style={styles.label}>
              {name ? t("book.mobilityOther", { name }) : t("book.mobilitySelf")}
            </CareText>
            <View style={styles.pills}>
              {MOBILITY.map((value) => (
                <Pill
                  key={value}
                  label={t(`book.mobility.${value}`)}
                  selected={(details?.mobility ?? "walks") === value}
                  onPress={() => setTrip({ mobility: value })}
                />
              ))}
            </View>
          </View>
          <Checkbox checked={details?.returnHome ?? true} onChange={(returnHome) => setTrip({ returnHome })}>
            <CareText style={styles.body}>{t("book.returnHome")}</CareText>
          </Checkbox>
          <Note icon={Car}>{t("book.cabNote")}</Note>
        </>
      )}

      <SlotPicker
        key={addressId ?? "none"}
        addressId={addressId}
        serviceIds={serviceIds}
        value={draft.window}
        onChange={(window) => draft.set({ window })}
        dateTitle={trip ? t("book.pickupDate") : undefined}
        windowTitle={trip ? t("book.pickupTime") : undefined}
      />

      <Sheet visible={pickAddress} onClose={() => setPickAddress(false)} title={t("area.visitAddress")}>
        {addresses.data?.map((value) => (
          <Radio
            key={value.id}
            selected={value.id === addressId}
            label={`${t(`address.${value.label}`)} · ${value.oneLine}`}
            onPress={() => {
              draft.set({ addressId: value.id, window: null });
              setPickAddress(false);
            }}
          />
        ))}
        <Btn
          kind="outline"
          icon={Plus}
          title={t("book.newAddress")}
          onPress={() => {
            setPickAddress(false);
            router.push("/location");
          }}
        />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  address: { fontSize: 16, lineHeight: 23, color: c.text },
  group: { gap: 8 },
  label: { fontSize: 16, color: c.text },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  body: { fontSize: 15.5, lineHeight: 22, color: c.text },
});
