import { z } from "zod";

// ---------- primitives ----------
export const Paise = z.number().int().nonnegative();
export const IsoDateTime = z.string().datetime();
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const Phone = z.string().regex(/^\+91[6-9]\d{9}$/);
export const ContactPhone = z.string().regex(/^\+[1-9]\d{7,14}$/);
export const PinCode = z.string().regex(/^\d{6}$/);
export const Lang = z.enum(["en", "hi"]);

// ---------- auth ----------
export const OtpSent = z.object({
  resendInSec: z.number().int(),
  expiresInSec: z.number().int(),
  codeLength: z.literal(6),
});
export const Session = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresAt: IsoDateTime,
  isNewUser: z.boolean(), // true → go to 04 Create account
});

// ---------- account ----------
export const ConsentType = z.enum([
  "terms",
  "privacy_notice",
  "whatsapp_updates",
  "tips_offers",
]);
export const Consent = z.object({
  type: ConsentType,
  granted: z.boolean(),
  version: z.string(),
  at: IsoDateTime,
});
export const CreateAccount = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email().optional(),
  bookingFor: z.enum(["self", "family"]),
  consents: z
    .array(
      z.object({
        type: ConsentType,
        granted: z.boolean(),
        version: z.string(),
      }),
    )
    .refine(
      (c) =>
        c.some((x) => x.type === "terms" && x.granted) &&
        c.some((x) => x.type === "privacy_notice" && x.granted),
      "Terms and Privacy Notice are required",
    ),
});
export const Preferences = z.object({
  language: Lang,
  textSize: z.enum(["default", "large", "larger"]),
  notifications: z.object({
    sms: z.boolean(),
    whatsapp: z.boolean(),
    push: z.boolean(),
  }),
});
export const Me = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: Phone,
  phoneVerified: z.boolean(),
  email: z.string().email().nullable(),
  selfPatientId: z.string(),
  preferences: Preferences,
  defaultAddressId: z.string().nullable(),
});
export const UpdateMe = Me.pick({ fullName: true, email: true }).partial();
export const ConsentSummary = z.object({
  consents: z.array(Consent),
  familyPermissions: z.array(
    z.object({ patientId: z.string(), name: z.string(), since: IsoDate }),
  ),
});

// ---------- addresses ----------
export const AddressLabel = z.enum(["home", "parents", "other"]);
export const AddressInput = z.object({
  line1: z.string().min(3), // Flat or house number, building or society
  area: z.string().min(2), // Area or sector
  landmark: z.string().optional(),
  city: z.string(),
  pinCode: PinCode,
  state: z.string(),
  label: AddressLabel,
  location: z.object({ lat: z.number(), lng: z.number() }).optional(),
});
export const Address = AddressInput.extend({
  id: z.string(),
  oneLine: z.string(),
});
export const AreaCheck = z.object({
  served: z.boolean(),
  areaName: z.string().nullable(), // "Sector 121, Noida 201301"
  availableCategorySlugs: z.array(z.string()), // empty when not served
  servedCities: z.array(z.string()), // shown on 08
});

// ---------- catalogue ----------
export const OrderRequirement = z.enum([
  "none",
  "doctors_order",
  "doctors_order_and_approval",
]);
export const PriceUnit = z.enum([
  "per_visit",
  "per_shift",
  "per_month",
  "coordination_fee",
  "lab_price_extra",
]);
export const PreferenceOption = z.object({
  id: z.string(),
  label: z.string(),
  pricePaise: Paise,
});
export const ServiceCard = z.object({
  id: z.string(),
  categorySlug: z.string(),
  subcategory: z.string(),
  name: z.string(),
  pricePaise: Paise,
  priceUnit: PriceUnit,
  durationLabel: z.string(), // "Up to 1 hour", "15–20 min", "Monthly rental"
  order: OrderRequirement,
  popular: z.boolean(),
  imageKey: z.string(),
  hasPreferences: z.boolean(),
  allowsQuantity: z.boolean(),
});
export const CancellationPolicy = z.object({
  freeUntilHoursBefore: z.number(),
  keptAfterPaise: Paise,
  text: z.string(),
});
export const Service = ServiceCard.extend({
  description: z.string(),
  whoComes: z.string(), // "Nurse with GNM or B.Sc. Nursing"
  preferences: z.array(PreferenceOption), // empty if none
  preferenceNote: z.string().nullable(),
  approvalNote: z.string().nullable(), // screen 27 text when order = approval
  notForEmergencies: z.boolean(),
  cancellationPolicy: CancellationPolicy,
});
export const CategorySummary = z.object({
  slug: z.string(),
  name: z.string(),
  subtitle: z.string(),
  iconKey: z.string(),
});
export const CategoryDetail = CategorySummary.extend({
  description: z.string(),
  subcategories: z.array(
    z.object({ name: z.string(), services: z.array(ServiceCard) }),
  ),
  footnote: z.string().nullable(),
  emergencyWarning: z.string().nullable(), // urgent-care page (20)
});
export const HomeFeed = z.object({
  greetingName: z.string().nullable(),
  address: Address.nullable(),
  unreadNotifications: z.number().int(),
  categories: z.array(CategorySummary),
  mostBooked: z.array(ServiceCard),
  forParents: z.array(ServiceCard),
  bookAgain: z.array(
    z.object({
      serviceId: z.string(),
      serviceName: z.string(),
      professionalName: z.string(),
      lastOn: IsoDate,
    }),
  ),
  upcomingVisit: z.lazy(() => BookingCard).nullable(), // screen 54
  supportHours: z.string(),
  priceNote: z.string().nullable(),
});
export const SearchResult = z.object({
  query: z.string(),
  services: z.array(ServiceCard),
  suggestions: z.array(z.string()), // shown on 14 no results
});

// ---------- cart / quotes ----------
export const CartItem = z.object({
  serviceId: z.string(),
  quantity: z.number().int().min(1).max(31),
  preferenceId: z.string().nullable(),
});
export const QuoteRequest = z.object({
  items: z.array(CartItem).min(1),
  addressId: z.string().optional(),
});
export const Quote = z.object({
  categorySlug: z.string(),
  lines: z.array(
    z.object({
      label: z.string(),
      amountPaise: Paise.nullable(),
      note: z.string().nullable(),
    }),
  ),
  travelChargePaise: Paise,
  totalPaise: Paise,
  needsPrescription: z.boolean(),
  needsApproval: z.boolean(),
  cancellationPolicy: CancellationPolicy,
  nextStepsText: z.string(),
});

// ---------- family / patients ----------
export const Relation = z.enum([
  "self",
  "father",
  "mother",
  "mother_in_law",
  "father_in_law",
  "spouse",
  "other",
]);
export const Sex = z.enum(["female", "male", "other"]);
export const Patient = z.object({
  id: z.string(),
  fullName: z.string(),
  initials: z.string(),
  relation: Relation,
  age: z.number().int(),
  sex: Sex,
  permissionSince: IsoDate.nullable(), // null for self
  permissionActive: z.boolean(),
});
export const HealthDetailsInput = z.object({
  conditions: z.string().optional(),
  allergies: z.string().optional(),
  medicines: z.string().optional(),
  emergencyContact: z.object({ name: z.string(), phone: Phone }).optional(),
});
export const PatientDetail = Patient.extend({
  conditions: z.string().nullable(),
  allergies: z.string().nullable(),
  medicines: z.string().nullable(),
  emergencyContact: z.object({ name: z.string(), phone: Phone }).nullable(),
  visibilityNote: z.string(),
});
export const NewFamilyMember = z.object({
  fullName: z.string().min(2),
  relation: Relation.exclude(["self"]),
  age: z.number().int().min(0).max(120),
  sex: Sex,
  phone: Phone.optional(),
  permissionConfirmed: z.literal(true),
});

// ---------- uploads ----------
export const UploadTicket = z.object({
  uploadId: z.string(),
  uploadUrl: z.string().url(),
  headers: z.record(z.string(), z.string()),
  maxBytes: z.literal(10 * 1024 * 1024),
});
export const UploadedFile = z.object({
  uploadId: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
});

// ---------- slots ----------
export const SlotWindow = z.object({
  id: z.string(),
  start: IsoDateTime,
  end: IsoDateTime,
  label: z.string(), // "10:30–11:30 AM"
  period: z.enum(["morning", "afternoon", "evening"]),
  available: z.boolean(),
});
export const SlotDay = z.object({
  date: IsoDate,
  dayLabel: z.string(),
  full: z.boolean(),
  windows: z.array(SlotWindow),
});

// ---------- bookings ----------
export const BookingStatus = z.enum([
  "pending_payment",
  "payment_failed",
  "awaiting_approval",
  "approval_declined",
  "unassigned",
  "assigned",
  "on_the_way",
  "running_late",
  "in_progress",
  "completed",
  "cancelled",
  "expired",
]);
export const RedFlag = z.enum([
  "chest_pain",
  "severe_breathlessness",
  "fainting_confusion",
  "stroke_signs",
  "heavy_bleeding",
  "fever_stiff_neck_rash",
]);
export const HealthCheck = z.object({
  redFlagsPresent: z.boolean(), // true → server returns EMERGENCY_STOP (screen 32)
  notesForProfessional: z.string().max(1000).optional(),
  allergiesConfirmed: z.boolean(),
  medicinesConfirmed: z.boolean(),
  prescriptionUploadId: z.string().optional(),
});
export const TripDetails = z.object({
  // companion / hospital trip (64)
  hospital: z.string(),
  department: z.string().optional(),
  mobility: z.enum(["walks", "walking_stick", "wheelchair"]),
  returnHome: z.boolean(),
});
export const NewBooking = z.object({
  items: z.array(CartItem).min(1),
  patientId: z.string(),
  addressId: z.string(),
  windowId: z.string(),
  healthCheck: HealthCheck,
  trip: TripDetails.optional(),
  acceptedTerms: z.literal(true),
  patientPermissionConfirmed: z.literal(true),
});
export const ProfessionalBrief = z.object({
  id: z.string(),
  name: z.string(),
  initials: z.string(),
  role: z.string(),
  qualification: z.string(),
  yearsExperience: z.number().int(),
  registrationCheckedOn: IsoDate,
});
export const TimelineStep = z.object({
  key: z.enum([
    "booked",
    "assigned",
    "on_the_way",
    "running_late",
    "in_progress",
    "completed",
    "cancelled",
    "refund_started",
    "refund_complete",
  ]),
  label: z.string(),
  state: z.enum(["done", "current", "upcoming"]),
  at: IsoDateTime.nullable(),
  note: z.string().nullable(),
});
export const Booking = z.object({
  id: z.string(),
  status: BookingStatus,
  headline: z.string(), // "Nurse assigned", "Running late"
  message: z.string(), // "Priya Verma will arrive 10:30–11:30 AM."
  services: z.array(
    z.object({
      serviceId: z.string(),
      name: z.string(),
      quantity: z.number(),
      preference: z.string().nullable(),
      amountPaise: Paise,
    }),
  ),
  patient: Patient.pick({ id: true, fullName: true, age: true, sex: true }),
  address: Address,
  window: SlotWindow,
  assignBy: IsoDateTime.nullable(), // "We'll assign a nurse by 7:30 AM"
  holdExpiresAt: IsoDateTime.nullable(),
  professional: ProfessionalBrief.nullable(),
  visitCode: z.string().length(4).nullable(),
  eta: z
    .object({
      minutes: z.number(),
      distanceKm: z.number(),
      progress: z.number().min(0).max(1),
    })
    .nullable(),
  revisedArrival: IsoDateTime.nullable(), // running late
  arrivedAt: IsoDateTime.nullable(),
  finishedAt: IsoDateTime.nullable(),
  timeline: z.array(TimelineStep),
  payment: z.object({
    totalPaise: Paise,
    method: z.enum(["upi", "card", "netbanking"]).nullable(),
    state: z.enum([
      "pending",
      "paid",
      "on_hold",
      "failed",
      "refund_started",
      "refunded",
    ]),
    label: z.string(), // "₹599 paid · UPI"
  }),
  actions: z.object({
    canReschedule: z.boolean(),
    canCancel: z.boolean(),
    freeCancelUntil: IsoDateTime.nullable(),
    canCall: z.boolean(),
    canRate: z.boolean(),
    hasSummary: z.boolean(),
  }),
  createdAt: IsoDateTime,
});
export const BookingCard = Booking.pick({
  id: true,
  status: true,
  headline: true,
  window: true,
}).extend({
  serviceName: z.string(),
  patientName: z.string(),
});
export const PaymentOrder = z.object({
  paymentId: z.string(),
  gateway: z.literal("razorpay"),
  keyId: z.string(),
  orderId: z.string(),
  amountPaise: Paise,
  currency: z.literal("INR"),
  simulated: z.boolean(),
});
export const BookingEvent = z.object({
  bookingId: z.string(),
  status: BookingStatus,
  at: IsoDateTime,
});
export const CancellationQuote = z.object({
  refundPaise: Paise,
  keptPaise: Paise,
  freeCancellation: z.boolean(),
  explanation: z.string(),
  refundEta: z.string(), // "Back to your account in 3–5 working days."
});

// ---------- after the visit ----------
export const VisitSummary = z.object({
  bookingId: z.string(),
  professional: ProfessionalBrief,
  patientName: z.string(),
  visitStart: IsoDateTime,
  visitEnd: IsoDateTime,
  serviceName: z.string(),
  consentNote: z.string(),
  readings: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      unit: z.string().nullable(),
    }),
  ),
  notes: z.string(),
  suggestion: z
    .object({
      text: z.string(),
      serviceId: z.string().nullable(),
      disclaimer: z.string(),
    })
    .nullable(),
});
export const RatingInput = z.object({
  stars: z.number().int().min(1).max(5),
  tags: z.array(
    z.enum([
      "on_time",
      "explained_clearly",
      "respectful",
      "gentle_care",
      "clean_hygienic",
    ]),
  ),
  comment: z.string().max(1000).optional(),
});
export const ConcernInput = z.object({
  bookingId: z.string().optional(),
  topic: z.enum([
    "quality_of_care",
    "behaviour",
    "medicines_procedure",
    "privacy",
    "other",
  ]),
  description: z.string().min(10).max(2000),
});
export const ProfessionalProfile = ProfessionalBrief.extend({
  languages: z.array(z.string()),
  checks: z.array(
    z.object({
      label: z.string(),
      detail: z.string(),
      checkedOn: IsoDate.nullable(),
    }),
  ),
});
export const SupportInfo = z.object({
  careTeamPhone: ContactPhone,
  hours: z.string(),
  whatsappNumber: ContactPhone,
  whatsappReply: z.string(),
  faqs: z.array(z.object({ q: z.string(), a: z.string() })),
});

export type Paise = z.infer<typeof Paise>;
export type IsoDateTime = z.infer<typeof IsoDateTime>;
export type IsoDate = z.infer<typeof IsoDate>;
export type Phone = z.infer<typeof Phone>;
export type ContactPhone = z.infer<typeof ContactPhone>;
export type PinCode = z.infer<typeof PinCode>;
export type Lang = z.infer<typeof Lang>;
export type OtpSent = z.infer<typeof OtpSent>;
export type Session = z.infer<typeof Session>;
export type ConsentType = z.infer<typeof ConsentType>;
export type Consent = z.infer<typeof Consent>;
export type CreateAccount = z.infer<typeof CreateAccount>;
export type Preferences = z.infer<typeof Preferences>;
export type Me = z.infer<typeof Me>;
export type UpdateMe = z.infer<typeof UpdateMe>;
export type ConsentSummary = z.infer<typeof ConsentSummary>;
export type AddressLabel = z.infer<typeof AddressLabel>;
export type AddressInput = z.infer<typeof AddressInput>;
export type Address = z.infer<typeof Address>;
export type AreaCheck = z.infer<typeof AreaCheck>;
export type OrderRequirement = z.infer<typeof OrderRequirement>;
export type PriceUnit = z.infer<typeof PriceUnit>;
export type PreferenceOption = z.infer<typeof PreferenceOption>;
export type ServiceCard = z.infer<typeof ServiceCard>;
export type Service = z.infer<typeof Service>;
export type CategorySummary = z.infer<typeof CategorySummary>;
export type CategoryDetail = z.infer<typeof CategoryDetail>;
export type HomeFeed = z.infer<typeof HomeFeed>;
export type SearchResult = z.infer<typeof SearchResult>;
export type CartItem = z.infer<typeof CartItem>;
export type QuoteRequest = z.infer<typeof QuoteRequest>;
export type Quote = z.infer<typeof Quote>;
export type Relation = z.infer<typeof Relation>;
export type Sex = z.infer<typeof Sex>;
export type Patient = z.infer<typeof Patient>;
export type HealthDetailsInput = z.infer<typeof HealthDetailsInput>;
export type PatientDetail = z.infer<typeof PatientDetail>;
export type NewFamilyMember = z.infer<typeof NewFamilyMember>;
export type UploadTicket = z.infer<typeof UploadTicket>;
export type UploadedFile = z.infer<typeof UploadedFile>;
export type SlotWindow = z.infer<typeof SlotWindow>;
export type SlotDay = z.infer<typeof SlotDay>;
export type BookingStatus = z.infer<typeof BookingStatus>;
export type RedFlag = z.infer<typeof RedFlag>;
export type HealthCheck = z.infer<typeof HealthCheck>;
export type TripDetails = z.infer<typeof TripDetails>;
export type NewBooking = z.infer<typeof NewBooking>;
export type ProfessionalBrief = z.infer<typeof ProfessionalBrief>;
export type TimelineStep = z.infer<typeof TimelineStep>;
export type Booking = z.infer<typeof Booking>;
export type BookingCard = z.infer<typeof BookingCard>;
export type PaymentOrder = z.infer<typeof PaymentOrder>;
export type BookingEvent = z.infer<typeof BookingEvent>;
export type CancellationQuote = z.infer<typeof CancellationQuote>;
export type VisitSummary = z.infer<typeof VisitSummary>;
export type RatingInput = z.infer<typeof RatingInput>;
export type ConcernInput = z.infer<typeof ConcernInput>;
export type ProfessionalProfile = z.infer<typeof ProfessionalProfile>;
export type SupportInfo = z.infer<typeof SupportInfo>;
