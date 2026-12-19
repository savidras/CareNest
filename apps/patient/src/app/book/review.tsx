/** Step 4 — review and pay (35). */
import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import {
  CalendarDays,
  CalendarX2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  IndianRupee,
  Landmark,
  Lock,
  MapPin,
  UserRound,
  type LucideProps,
} from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "@carenest/i18n";
import { theme } from "@carenest/ui";
import { ApiError } from "@carenest/api-client";
import { endpoints } from "@carenest/shared";
import { CareText } from "@/components/care-text";
import { Btn, Checkbox, DemoChip, Footer, HeaderBar, Loading, Note, Screen, Sheet } from "@/components/kit";
import { useMoney } from "@/components/catalogue";
import { usePatientLabels, useVisitDates } from "@/components/people";
import { useApiMutation, useApiQuery } from "@/lib/api-hooks";
import { useBookingDraft, type PaymentMethod } from "@/lib/booking";
import { useCart } from "@/lib/cart";

const c = theme.colors;
const METHODS: { value: PaymentMethod; icon: ComponentType<LucideProps>; hint?: boolean }[] = [
  { value: "upi", icon: IndianRupee, hint: true },
  { value: "card", icon: CreditCard },
  { value: "netbanking", icon: Landmark },
];

export default function Review() {
  const { t } = useTranslation();
  const router = useRouter();
  const money = useMoney();
  const dates = useVisitDates();
  const labels = usePatientLabels();
  const draft = useBookingDraft();
  const lines = useCart((state) => state.lines);
  const items = lines.map(({ serviceId, quantity, preferenceId }) => ({ serviceId, quantity, preferenceId }));
  const patient = useApiQuery(endpoints.family.get, { id: draft.patientId ?? "" }, { enabled: !!draft.patientId });
  const addresses = useApiQuery(endpoints.addresses.list, undefined);
  const address = addresses.data?.find((value) => value.id === draft.addressId);
  const quote = useApiQuery(endpoints.quotes.create, { items, addressId: draft.addressId ?? undefined });
  const create = useApiMutation(endpoints.bookings.create);
  // One key per review visit, so a double tap or a retry never makes two bookings.
  const key = useRef<string | null>(null);
  const [terms, setTerms] = useState(false);
  const [permission, setPermission] = useState(false);
  const [health, setHealth] = useState(false);
  const [policy, setPolicy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const self = patient.data?.relation === "self";
  const firstName = patient.data?.fullName.split(" ")[0] ?? "";
  const ready = !!quote.data && !!patient.data && !!address && !!draft.window && terms && (self || permission);

  async function pay() {
    if (!ready || !draft.patientId || !draft.addressId || !draft.window) return;
    setError(null);
    try {
      if (!draft.bookingId) {
        const booking = await create.mutateAsync({
          input: {
            items,
            patientId: draft.patientId,
            addressId: draft.addressId,
            windowId: draft.window.id,
            healthCheck: {
              redFlagsPresent: false,
              notesForProfessional: draft.notes.trim() || undefined,
              allergiesConfirmed: draft.allergiesConfirmed,
              medicinesConfirmed: draft.medicinesConfirmed,
              prescriptionUploadId: draft.prescription?.uploadId,
            },
            trip: draft.trip
              ? { ...draft.trip, hospital: draft.trip.hospital.trim(), department: draft.trip.department?.trim() || undefined }
              : undefined,
            acceptedTerms: true,
            patientPermissionConfirmed: true,
          },
          options: { idempotencyKey: (key.current ??= `booking-${Date.now()}-${Math.random().toString(36).slice(2)}`) },
        });
        draft.set({ bookingId: booking.id });
      }
      router.push("/book/paying");
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === "EMERGENCY_STOP") return router.replace("/book/emergency");
      setError(cause instanceof ApiError ? cause.message : t("common.error"));
    }
  }

  const total = quote.data?.totalPaise ?? 0;
  return (
    <Screen
      header={<HeaderBar title={t("book.reviewTitle")} step={t("book.step", { step: 4, total: 5 })} />}
      footer={
        <Footer style={styles.footer}>
          <View style={styles.flex}>
            <CareText style={styles.small}>{t("book.total")}</CareText>
            <CareText weight="bold" style={styles.footerTotal}>
              {money(total)}
            </CareText>
          </View>
          <Btn
            testID="book-pay"
            icon={Lock}
            title={t("book.pay", { amount: money(total) })}
            disabled={!ready}
            loading={create.isPending}
            onPress={() => void pay()}
            style={styles.footerBtn}
          />
        </Footer>
      }
    >
      {!patient.data || !quote.data || !address || !draft.window ? (
        <Loading />
      ) : (
        <>
          <View style={styles.card}>
            <Block
              icon={ClipboardList}
              label={t("cart.items", { count: lines.length })}
              onChange={() => router.push("/cart")}
              first
            >
              {lines.map((line) => (
                <CareText key={line.serviceId} style={styles.value}>
                  {[line.name, line.preferenceLabel].filter(Boolean).join(" · ")}
                  {line.quantity > 1 ? ` × ${line.quantity}` : ""}
                </CareText>
              ))}
            </Block>
            <Block icon={UserRound} label={t("book.patient")} onChange={() => router.push("/book/patient")}>
              <CareText style={styles.value}>{patient.data.fullName}</CareText>
              <CareText style={styles.small}>{labels.summary(patient.data)}</CareText>
            </Block>
            <Block icon={CalendarDays} label={t("book.when")} onChange={() => router.push("/book/time")}>
              <CareText style={styles.value}>{dates.full(draft.window.start)}</CareText>
              <CareText style={styles.small}>{t("book.arrival", { window: draft.window.label })}</CareText>
            </Block>
            <Block icon={MapPin} label={t("book.where")} onChange={() => router.push("/book/time")}>
              <CareText style={styles.value}>
                {t(`address.${address.label}`)}: {address.oneLine}
              </CareText>
              {!!address.landmark && <CareText style={styles.small}>{t("area.landmarkLine", { landmark: address.landmark })}</CareText>}
              {!!draft.trip && (
                <CareText style={styles.small}>
                  {t("book.tripTo", { hospital: draft.trip.hospital.trim() })} · {t(`book.mobility.${draft.trip.mobility}`)}
                </CareText>
              )}
            </Block>
          </View>

          <View style={[styles.card, styles.accordion]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: health }}
              onPress={() => setHealth((open) => !open)}
              style={styles.accordionHead}
            >
              <ClipboardList size={24} color={c.text} strokeWidth={1.8} />
              <CareText weight="semibold" style={[styles.cardTitle, styles.flex]}>
                {t("book.healthShared")}
              </CareText>
              {health ? <ChevronUp size={22} color={c.text} /> : <ChevronDown size={22} color={c.text} />}
            </Pressable>
            {health && (
              <View style={styles.healthBody}>
                <CareText style={styles.value}>{t("book.noRedFlags")}</CareText>
                {!!draft.notes.trim() && <CareText style={styles.value}>“{draft.notes.trim()}”</CareText>}
                <CareText style={styles.small}>
                  {t("book.allergies")}: {patient.data.allergies ?? t("book.noneRecorded")}
                </CareText>
                <CareText style={styles.small}>
                  {t("book.medicines")}: {patient.data.medicines ?? t("book.noneRecorded")}
                </CareText>
                {!!draft.prescription && (
                  <CareText style={styles.small}>
                    {t("book.prescriptionTitle")}: {draft.prescription.fileName}
                  </CareText>
                )}
              </View>
            )}
          </View>

          <View style={styles.card}>
            <CareText weight="semibold" style={styles.cardTitle}>
              {t("service.price")}
            </CareText>
            {quote.data.lines.map((row, index) => (
              <Line key={`${row.label}-${index}`} label={row.label} value={row.amountPaise === null ? (row.note ?? t("cart.shownByLab")) : money(row.amountPaise)} />
            ))}
            <Line label={t("cart.travel")} value={money(quote.data.travelChargePaise)} />
            <Line label={t("cart.total")} value={money(total)} strong />
          </View>

          <Note icon={CalendarX2} title={t("cart.freeCancel", { hours: quote.data.cancellationPolicy.freeUntilHoursBefore })}>
            <CareText style={styles.noteBody}>
              {t("cart.keptAfter", { amount: money(quote.data.cancellationPolicy.keptAfterPaise) })}{" "}
              <CareText weight="semibold" accessibilityRole="link" onPress={() => setPolicy(true)} style={styles.inlineLink}>
                {t("cart.fullPolicy")}
              </CareText>
            </CareText>
          </Note>

          {quote.data.needsApproval && (
            <Note tone="warning" title={t("service.clinicianFirst")}>
              {t("book.heldNote")}
            </Note>
          )}

          <View style={styles.card} accessibilityRole="radiogroup">
            <CareText weight="semibold" style={styles.cardTitle}>
              {t("book.payWith")}
            </CareText>
            {METHODS.map(({ value, icon: Icon, hint }) => {
              const selected = draft.method === value;
              return (
                <Pressable
                  key={value}
                  testID={`method-${value}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => draft.set({ method: value })}
                  style={styles.method}
                >
                  <View style={[styles.radio, selected && styles.radioOn]}>{selected && <View style={styles.radioDot} />}</View>
                  <Icon size={22} color={c.text} strokeWidth={1.8} />
                  <View style={styles.flex}>
                    <CareText weight="semibold" style={styles.value}>
                      {t(`book.methods.${value}`)}
                    </CareText>
                    {hint && <CareText style={styles.small}>{t("book.upiApps")}</CareText>}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Checkbox testID="accept-terms" checked={terms} onChange={setTerms}>
            <CareText style={styles.noteBody}>
              {t("book.agreeBefore")}
              <CareText weight="semibold" accessibilityRole="link" onPress={() => setPolicy(true)} style={styles.inlineLink}>
                {t("book.agreeLink")}
              </CareText>
              {t("book.agreeAfter")}
            </CareText>
          </Checkbox>
          {!self && (
            <Checkbox testID="accept-permission" checked={permission} onChange={setPermission}>
              <CareText style={styles.noteBody}>{t("book.withPermission", { name: patient.data.fullName })}</CareText>
            </Checkbox>
          )}
          <CareText style={styles.small}>
            {self ? t("book.consentSelf") : t("book.consentOther", { name: firstName })}
          </CareText>
          <DemoChip label={t("book.simulatedPayment")} />
          {!!error && <Note tone="error">{error}</Note>}

          <Sheet visible={policy} onClose={() => setPolicy(false)} title={t("service.cancellation")}>
            <CareText style={styles.noteBody}>{quote.data.cancellationPolicy.text}</CareText>
            <Btn title={t("common.done")} onPress={() => setPolicy(false)} />
          </Sheet>
        </>
      )}
    </Screen>
  );
}

function Block({
  icon: Icon,
  label,
  children,
  onChange,
  first,
}: {
  icon: ComponentType<LucideProps>;
  label: string;
  children: ReactNode;
  onChange: () => void;
  first?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View style={[styles.block, !first && styles.divider]}>
      <Icon size={22} color={c.text} strokeWidth={1.8} style={styles.blockIcon} />
      <View style={styles.flex}>
        <CareText style={styles.small}>{label}</CareText>
        {children}
      </View>
      <Btn kind="link" compact title={t("common.change")} accessibilityLabel={`${t("common.change")}: ${label}`} onPress={onChange} />
    </View>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[styles.line, styles.divider]}>
      <CareText weight={strong ? "bold" : "regular"} style={[styles.lineLabel, strong && styles.strong]}>
        {label}
      </CareText>
      <CareText weight="bold" style={[styles.lineValue, strong && styles.strong]}>
        {value}
      </CareText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
  },
  cardTitle: { fontSize: 17, lineHeight: 24, color: c.text, paddingVertical: 8 },
  block: { flexDirection: "row", gap: 12, paddingVertical: 12, alignItems: "flex-start" },
  blockIcon: { marginTop: 2 },
  divider: { borderTopWidth: 1, borderTopColor: c.border },
  value: { fontSize: 16, lineHeight: 23, color: c.text },
  small: { fontSize: 14, lineHeight: 20, color: c.muted },
  accordion: { paddingVertical: 0 },
  accordionHead: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 58 },
  healthBody: { gap: 6, paddingBottom: 16 },
  line: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 11 },
  lineLabel: { flex: 1, fontSize: 15.5, lineHeight: 22, color: c.text },
  lineValue: { maxWidth: "45%", fontSize: 15.5, lineHeight: 22, color: c.text, textAlign: "right" },
  strong: { fontSize: 16.5 },
  noteBody: { fontSize: 15.5, lineHeight: 23, color: c.text },
  inlineLink: { color: c.primary, textDecorationLine: "underline" },
  method: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: c.control,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: c.primary },
  radioDot: { width: 13, height: 13, borderRadius: 7, backgroundColor: c.primary },
  footer: { flexDirection: "row", alignItems: "center", gap: 16 },
  footerTotal: { fontSize: 20, color: c.text },
  footerBtn: { flex: 1.3 },
});
