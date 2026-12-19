import * as s from "@carenest/shared";
import * as seed from "./seed.ts";
import { apiError } from "../transport.ts";

export const categories = [...seed.categories, seed.urgentCategory].map(
  (value) => s.CategorySummary.parse(value),
);
/** Per-service artwork, matching the CareNest marketplace design. Falls back to the category icon. */
const imageKeys: Record<string, string> = {
  svc_nurse_1h: "nurse-cap",
  svc_nurse_2h: "nurse-house",
  svc_bp_spo2: "bp-gauge",
  svc_glucose: "glucometer",
  svc_vitals: "clipboard",
  svc_temp: "thermometer",
  svc_spo2_visit: "oximeter",
  svc_ecg: "ecg-monitor",
  svc_nebulisation: "nebuliser",
  svc_inj_im: "syringe",
  svc_inj_sc: "syringe",
  svc_inj_id: "vial",
  svc_iv_cannula: "iv-bag",
  svc_iv_fluid: "iv-bag",
  svc_iv_med: "capsule",
  svc_iv_monitor: "infusion-monitor",
  svc_iv_antibiotic: "vial",
  svc_att_4h: "heart-hands",
  svc_att_8h: "heart-hands",
  svc_att_12h: "heart-hands",
  svc_att_24h: "nurse-house",
  svc_att_night: "moon",
  svc_dementia_8h: "brain",
  svc_bathing: "bathtub",
  svc_bed_bath: "sponge",
  svc_companion_2h: "teacup",
  svc_senior_physician: "doctor-bag",
  svc_physio_general: "dumbbell",
  svc_physio_ortho: "bone",
  svc_physio_knee_rep: "knee",
  svc_physio_stroke: "brain",
  svc_lab_hba1c: "tube-red",
  svc_lab_lipid: "test-tubes",
  svc_lab_kft: "test-tubes",
  svc_glucometer: "glucometer",
  svc_o2_5l: "o2-concentrator",
  svc_o2_10l: "o2-concentrator",
  svc_hospital_bed: "hospital-bed",
  svc_urgent_doctor: "doctor-bag",
  svc_priority_nurse: "nurse-cap",
  svc_ambulance: "ambulance",
};
export const services = seed.services.map((value) => {
  const category = categories.find(
    (category) => category.slug === value.categorySlug,
  )!;
  const fields = value as Partial<s.Service> &
    Pick<
      s.Service,
      | "id"
      | "categorySlug"
      | "subcategory"
      | "name"
      | "pricePaise"
      | "durationLabel"
      | "order"
    >;
  return s.Service.parse({
    cancellationPolicy: seed.cancellationPolicy,
    priceUnit: "per_visit",
    popular: false,
    hasPreferences: false,
    allowsQuantity: false,
    imageKey: imageKeys[value.id] ?? category.iconKey,
    description: `${value.name} at home, with care arranged by CareNest.`,
    whoComes: "A qualified professional for the selected service",
    preferences: [],
    preferenceNote: null,
    approvalNote: null,
    notForEmergencies: true,
    ...fields,
    ...(fields.hasPreferences && !fields.preferences
      ? {
          preferences: [
            {
              id: "any",
              label: "Any available attendant",
              pricePaise: value.pricePaise,
            },
            {
              id: "male",
              label: "Male attendant",
              pricePaise: value.pricePaise,
            },
            {
              id: "female",
              label: "Female attendant",
              pricePaise: value.pricePaise,
            },
          ],
        }
      : {}),
  });
});
export function getService(id: string) {
  const service = services.find((service) => service.id === id);
  if (!service) throw apiError(404, "NOT_FOUND", "Service not found.");
  return service;
}
export function pricedItems(items: s.CartItem[]) {
  const values = items.map((item) => {
    const service = getService(item.serviceId);
    if (!service.allowsQuantity && item.quantity !== 1)
      throw apiError(
        422,
        "INVALID_QUANTITY",
        "This service allows one visit per booking.",
      );
    const preference =
      item.preferenceId === null
        ? undefined
        : service.preferences.find(
            (preference) => preference.id === item.preferenceId,
          );
    if (item.preferenceId !== null && !preference)
      throw apiError(
        422,
        "INVALID_PREFERENCE",
        "Choose an available preference.",
      );
    return {
      item,
      service,
      preference,
      amountPaise:
        item.quantity * (preference?.pricePaise ?? service.pricePaise),
    };
  });
  if (new Set(values.map((value) => value.service.categorySlug)).size !== 1)
    throw apiError(
      409,
      "CART_CATEGORY_MISMATCH",
      "Your cart can contain services from one category only.",
    );
  return values;
}
export function quote(items: s.CartItem[]): s.Quote {
  const values = pricedItems(items);
  const samples = values.filter(
    (value) => value.service.priceUnit === "lab_price_extra",
  );
  const lines: s.Quote["lines"] = values
    .filter((value) => value.service.priceUnit !== "lab_price_extra")
    .map((value) => ({
      label:
        value.item.quantity > 1
          ? `${value.service.name} × ${value.item.quantity}`
          : value.service.name,
      amountPaise: value.amountPaise,
      note: null,
    }));
  if (samples.length) {
    lines.push({
      label: "Sample collection visit (all samples)",
      amountPaise: 19900,
      note: null,
    });
    for (const sample of samples)
      lines.push({
        label: sample.service.name,
        amountPaise: null,
        note: "Shown by partner lab",
      });
  }
  return {
    categorySlug: values[0].service.categorySlug,
    lines,
    travelChargePaise: 0,
    totalPaise: lines.reduce(
      (total, line) => total + (line.amountPaise ?? 0),
      0,
    ),
    needsPrescription: values.some((value) => value.service.order !== "none"),
    needsApproval: values.some(
      (value) => value.service.order === "doctors_order_and_approval",
    ),
    cancellationPolicy: seed.cancellationPolicy,
    nextStepsText:
      "Choose who the visit is for, add health details, then choose an arrival window.",
  };
}
