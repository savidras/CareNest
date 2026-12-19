// Fictional demo data from the supplied contract; not production records.
export const DEMO_TODAY = "2026-12-17"; // screens show "Today 17 Dec"; mock clock starts here

export const user = {
  id: "usr_ananya",
  fullName: "Ananya Sharma",
  phone: "+919876543210",
  phoneVerified: true,
  email: "ananya.sharma@example.com",
  selfPatientId: "pat_ananya",
  preferences: {
    language: "en",
    textSize: "default",
    notifications: { sms: true, whatsapp: true, push: true },
  },
  defaultAddressId: "adr_home",
};

export const consents = [
  {
    type: "terms",
    granted: true,
    version: "2026-12",
    at: "2026-12-17T04:30:00Z",
  },
  {
    type: "privacy_notice",
    granted: true,
    version: "2026-12",
    at: "2026-12-17T04:30:00Z",
  },
  {
    type: "whatsapp_updates",
    granted: true,
    version: "2026-12",
    at: "2026-12-17T04:30:00Z",
  },
  {
    type: "tips_offers",
    granted: false,
    version: "2026-12",
    at: "2026-12-17T04:30:00Z",
  },
];

export const addresses = [
  {
    id: "adr_home",
    label: "home",
    line1: "A-1204, Ivory Towers",
    area: "Sector 121",
    landmark: "Opposite Sector 121 Community Park",
    city: "Noida",
    pinCode: "201301",
    state: "Uttar Pradesh",
    location: { lat: 28.5916, lng: 77.3913 },
    oneLine: "A-1204, Ivory Towers, Sector 121, Noida, Uttar Pradesh 201301",
  },
];

export const servedCities = [
  "Delhi",
  "Noida",
  "Greater Noida",
  "Ghaziabad",
  "Gurugram",
];
// Served PIN prefixes for the mock: 110 (Delhi), 2013 (Noida/Greater Noida), 2010 (Ghaziabad), 1220 (Gurugram)
export const servedPinPrefixes = ["110", "2013", "2010", "1220"];

export const patients = [
  {
    id: "pat_ananya",
    fullName: "Ananya Sharma",
    initials: "AS",
    relation: "self",
    age: 34,
    sex: "female",
    permissionSince: null,
    permissionActive: true,
  },
  {
    id: "pat_rajesh",
    fullName: "Rajesh Sharma",
    initials: "RS",
    relation: "father",
    age: 72,
    sex: "male",
    permissionSince: "2026-11-12",
    permissionActive: true,
    conditions: "High blood pressure, Type 2 diabetes",
    allergies: "Penicillin",
    medicines: "Amlodipine 5 mg once a day; Metformin 500 mg twice a day",
    emergencyContact: { name: "Ananya Sharma", phone: "+919876543210" },
  },
  {
    id: "pat_sunita",
    fullName: "Sunita Sharma",
    initials: "SS",
    relation: "mother",
    age: 68,
    sex: "female",
    permissionSince: "2026-11-12",
    permissionActive: true,
    conditions: null,
    allergies: null,
    medicines: null,
    emergencyContact: null,
  },
];

export const categories = [
  {
    slug: "home-nursing",
    name: "Home nursing",
    subtitle: "Nurse visits · Monitoring · Tests and therapy",
    iconKey: "nurse-cap",
  },
  {
    slug: "injections-iv",
    name: "Injections & IV",
    subtitle: "Injections · IV therapy · Catheter and tubes · Specialised care",
    iconKey: "syringe",
  },
  {
    slug: "elderly-care",
    name: "Elderly care",
    subtitle: "Attendants · Personal care · Mobility · Company",
    iconKey: "heart-hands",
  },
  {
    slug: "wound-care",
    name: "Wound care",
    subtitle: "Dressings · After surgery · Stoma care",
    iconKey: "bandage",
  },
  {
    slug: "physiotherapy",
    name: "Physiotherapy",
    subtitle:
      "General · After surgery · Neuro · Walking and balance · Breathing",
    iconKey: "dumbbell",
  },
  {
    slug: "doctor-at-home",
    name: "Doctor at home",
    subtitle: "Home visits · Online",
    iconKey: "doctor-bag",
  },
  {
    slug: "hospital-help",
    name: "Hospital help",
    subtitle: "Hospital companion · Admission and discharge · Coordination",
    iconKey: "hospital",
  },
  {
    slug: "tests-at-home",
    name: "Tests at home",
    subtitle: "Sample collection · Tests at home · Imaging",
    iconKey: "test-tubes",
  },
  {
    slug: "equipment",
    name: "Equipment",
    subtitle:
      "Oxygen and breathing · Beds and mattresses · Mobility · Monitoring",
    iconKey: "wheelchair",
  },
];
export const urgentCategory = {
  slug: "urgent",
  name: "Urgent help today",
  subtitle: "Priority visits, ambulance and admission coordination",
  iconKey: "ambulance",
};

// helper: s(id, cat, sub, name, rupees, unit, duration, order, popular?, prefs?)
const R = (r: number) => r * 100;
export const services = [
  // Home nursing (15)
  {
    id: "svc_nurse_1h",
    categorySlug: "home-nursing",
    subcategory: "Nurse visits",
    name: "General nurse home visit",
    pricePaise: R(599),
    priceUnit: "per_visit",
    durationLabel: "Up to 1 hour",
    order: "none",
    popular: true,
    imageKey: "nurse-cap",
    hasPreferences: true,
    allowsQuantity: false,
    description:
      "Check-up, vitals and care advice, with a written visit summary.",
    whoComes: "Nurse with GNM or B.Sc. Nursing",
    preferences: [
      { id: "any", label: "Any available nurse", pricePaise: R(599) },
      { id: "male", label: "Male nurse", pricePaise: R(699) },
      { id: "female", label: "Female nurse", pricePaise: R(699) },
    ],
    preferenceNote:
      "Same qualification either way. We tell you before the visit if we can’t match your preference.",
  },
  {
    id: "svc_nurse_2h",
    categorySlug: "home-nursing",
    subcategory: "Nurse visits",
    name: "Nurse home visit, up to 2 hours",
    pricePaise: R(899),
    priceUnit: "per_visit",
    durationLabel: "Up to 2 hours",
    order: "none",
  },
  {
    id: "svc_bp_spo2",
    categorySlug: "home-nursing",
    subcategory: "Monitoring",
    name: "BP, pulse and SpO₂ monitoring",
    pricePaise: R(299),
    durationLabel: "15–20 min",
    order: "none",
  },
  {
    id: "svc_glucose",
    categorySlug: "home-nursing",
    subcategory: "Monitoring",
    name: "Blood glucose monitoring",
    pricePaise: R(299),
    durationLabel: "15 min",
    order: "none",
  },
  {
    id: "svc_vitals",
    categorySlug: "home-nursing",
    subcategory: "Monitoring",
    name: "Complete vitals assessment",
    pricePaise: R(399),
    durationLabel: "20–30 min",
    order: "none",
    popular: true,
  },
  {
    id: "svc_temp",
    categorySlug: "home-nursing",
    subcategory: "Monitoring",
    name: "Temperature monitoring",
    pricePaise: R(199),
    durationLabel: "15 min",
    order: "none",
  },
  {
    id: "svc_spo2_visit",
    categorySlug: "home-nursing",
    subcategory: "Monitoring",
    name: "Oxygen saturation monitoring visit",
    pricePaise: R(299),
    durationLabel: "15–20 min",
    order: "none",
  },
  {
    id: "svc_ecg",
    categorySlug: "home-nursing",
    subcategory: "Tests and therapy",
    name: "ECG at home (technician visit)",
    pricePaise: R(799),
    durationLabel: "20–30 min",
    order: "none",
  },
  {
    id: "svc_nebulisation",
    categorySlug: "home-nursing",
    subcategory: "Tests and therapy",
    name: "Nebulisation assistance",
    pricePaise: R(399),
    durationLabel: "20–30 min",
    order: "doctors_order",
  },

  // Injections & IV (16, 23, 27)
  {
    id: "svc_inj_im",
    categorySlug: "injections-iv",
    subcategory: "Injections",
    name: "Injection into the muscle (IM)",
    pricePaise: R(299),
    durationLabel: "15–20 min",
    order: "doctors_order",
  },
  {
    id: "svc_inj_sc",
    categorySlug: "injections-iv",
    subcategory: "Injections",
    name: "Injection under the skin (SC)",
    pricePaise: R(299),
    durationLabel: "15–20 min",
    order: "doctors_order",
  },
  {
    id: "svc_inj_id",
    categorySlug: "injections-iv",
    subcategory: "Injections",
    name: "Intradermal injection",
    pricePaise: R(399),
    durationLabel: "15–20 min",
    order: "doctors_order_and_approval",
  },
  {
    id: "svc_iv_cannula",
    categorySlug: "injections-iv",
    subcategory: "IV therapy",
    name: "IV cannulation",
    pricePaise: R(399),
    durationLabel: "20–30 min",
    order: "doctors_order_and_approval",
  },
  {
    id: "svc_iv_fluid",
    categorySlug: "injections-iv",
    subcategory: "IV therapy",
    name: "Prescribed IV fluid administration",
    pricePaise: R(699),
    durationLabel: "Depends on prescription",
    order: "doctors_order_and_approval",
    description: "IV fluids given exactly as prescribed, with monitoring.",
    whoComes: "Nurse trained for the procedure",
    approvalNote:
      "Upload the doctor’s order at checkout. A CareNest clinician reviews it, usually within 2 working hours. We hold the amount and charge only if approved.",
  },
  {
    id: "svc_iv_med",
    categorySlug: "injections-iv",
    subcategory: "IV therapy",
    name: "Prescribed IV medication administration",
    pricePaise: R(599),
    durationLabel: "Depends on prescription",
    order: "doctors_order_and_approval",
  },
  {
    id: "svc_iv_monitor",
    categorySlug: "injections-iv",
    subcategory: "IV therapy",
    name: "IV infusion monitoring, up to 2 hours",
    pricePaise: R(899),
    durationLabel: "Up to 2 hours",
    order: "doctors_order_and_approval",
  },
  {
    id: "svc_iv_antibiotic",
    categorySlug: "injections-iv",
    subcategory: "IV therapy",
    name: "IV antibiotic administration",
    pricePaise: R(699),
    durationLabel: "Depends on prescription",
    order: "doctors_order_and_approval",
  },

  // Elderly care (17, 24) — attendants allow quantity (shifts) and a female/male preference
  {
    id: "svc_att_4h",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Patient attendant, 4 hours",
    pricePaise: R(499),
    priceUnit: "per_shift",
    durationLabel: "4 hours",
    order: "none",
    allowsQuantity: true,
    hasPreferences: true,
  },
  {
    id: "svc_att_8h",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Patient attendant, 8 hours",
    pricePaise: R(899),
    priceUnit: "per_shift",
    durationLabel: "8 hours",
    order: "none",
    allowsQuantity: true,
    hasPreferences: true,
  },
  {
    id: "svc_att_12h",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Patient attendant, 12 hours",
    pricePaise: R(1099),
    priceUnit: "per_shift",
    durationLabel: "12 hours",
    order: "none",
    popular: true,
    allowsQuantity: true,
    hasPreferences: true,
  },
  {
    id: "svc_att_24h",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Patient attendant, 24 hours",
    pricePaise: R(1699),
    priceUnit: "per_shift",
    durationLabel: "24 hours",
    order: "none",
    allowsQuantity: true,
    hasPreferences: true,
  },
  {
    id: "svc_att_night",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Night attendant, 12 hours",
    pricePaise: R(1199),
    priceUnit: "per_shift",
    durationLabel: "8 PM–8 AM",
    order: "none",
    allowsQuantity: true,
  },
  {
    id: "svc_dementia_8h",
    categorySlug: "elderly-care",
    subcategory: "Attendants",
    name: "Dementia-trained caregiver, 8 hours",
    pricePaise: R(1199),
    priceUnit: "per_shift",
    durationLabel: "8 hours",
    order: "none",
    allowsQuantity: true,
  },
  {
    id: "svc_bathing",
    categorySlug: "elderly-care",
    subcategory: "Personal care",
    name: "Bathing and personal hygiene assistance",
    pricePaise: R(399),
    durationLabel: "45 min",
    order: "none",
  },
  {
    id: "svc_bed_bath",
    categorySlug: "elderly-care",
    subcategory: "Personal care",
    name: "Bed bath",
    pricePaise: R(399),
    durationLabel: "45 min",
    order: "none",
  },
  {
    id: "svc_companion_2h",
    categorySlug: "elderly-care",
    subcategory: "Company",
    name: "Companionship visit for seniors, 2 hours",
    pricePaise: R(499),
    durationLabel: "2 hours",
    order: "none",
  },

  // Doctor at home
  {
    id: "svc_senior_physician",
    categorySlug: "doctor-at-home",
    subcategory: "Home visits",
    name: "Senior citizen physician visit",
    pricePaise: R(1499),
    durationLabel: "30–45 min",
    order: "none",
  },

  // Physiotherapy (22)
  {
    id: "svc_physio_general",
    categorySlug: "physiotherapy",
    subcategory: "General",
    name: "General physiotherapy session",
    pricePaise: R(899),
    durationLabel: "45–60 min",
    order: "none",
  },
  {
    id: "svc_physio_ortho",
    categorySlug: "physiotherapy",
    subcategory: "General",
    name: "Orthopaedic physiotherapy",
    pricePaise: R(999),
    durationLabel: "45–60 min",
    order: "none",
  },
  {
    id: "svc_physio_knee_rep",
    categorySlug: "physiotherapy",
    subcategory: "After surgery",
    name: "Knee replacement rehabilitation",
    pricePaise: R(1199),
    durationLabel: "45–60 min",
    order: "none",
  },
  {
    id: "svc_physio_stroke",
    categorySlug: "physiotherapy",
    subcategory: "Neuro",
    name: "Stroke rehabilitation",
    pricePaise: R(1299),
    durationLabel: "45–60 min",
    order: "none",
  },

  // Tests at home (18, 25) — one ₹199 collection visit covers all samples; lab price shown by partner lab
  {
    id: "svc_lab_hba1c",
    categorySlug: "tests-at-home",
    subcategory: "Sample collection",
    name: "HbA1c sample collection",
    pricePaise: 0,
    priceUnit: "lab_price_extra",
    durationLabel: "15 min",
    order: "none",
  },
  {
    id: "svc_lab_lipid",
    categorySlug: "tests-at-home",
    subcategory: "Sample collection",
    name: "Lipid profile sample collection",
    pricePaise: 0,
    priceUnit: "lab_price_extra",
    durationLabel: "15 min",
    order: "none",
  },
  {
    id: "svc_lab_kft",
    categorySlug: "tests-at-home",
    subcategory: "Sample collection",
    name: "KFT sample collection",
    pricePaise: 0,
    priceUnit: "lab_price_extra",
    durationLabel: "15 min",
    order: "none",
  },
  {
    id: "svc_glucometer",
    categorySlug: "tests-at-home",
    subcategory: "Tests at home",
    name: "Blood sugar check (glucometer)",
    pricePaise: R(199),
    durationLabel: "10 min",
    order: "none",
  },

  // Equipment (19) — monthly rental
  {
    id: "svc_o2_5l",
    categorySlug: "equipment",
    subcategory: "Oxygen and breathing",
    name: "Oxygen concentrator (5 L)",
    pricePaise: R(4500),
    priceUnit: "per_month",
    durationLabel: "Monthly rental",
    order: "doctors_order",
  },
  {
    id: "svc_o2_10l",
    categorySlug: "equipment",
    subcategory: "Oxygen and breathing",
    name: "Oxygen concentrator (10 L)",
    pricePaise: R(6500),
    priceUnit: "per_month",
    durationLabel: "Monthly rental",
    order: "doctors_order",
  },
  {
    id: "svc_hospital_bed",
    categorySlug: "equipment",
    subcategory: "Beds and mattresses",
    name: "Hospital bed",
    pricePaise: R(4500),
    priceUnit: "per_month",
    durationLabel: "Monthly rental",
    order: "none",
  },

  // Urgent (20)
  {
    id: "svc_urgent_doctor",
    categorySlug: "urgent",
    subcategory: "Urgent visits",
    name: "Urgent doctor home consultation",
    pricePaise: R(1999),
    durationLabel: "Today, subject to availability",
    order: "none",
  },
  {
    id: "svc_priority_nurse",
    categorySlug: "urgent",
    subcategory: "Urgent visits",
    name: "Priority nurse visit",
    pricePaise: R(999),
    durationLabel: "Today, subject to availability",
    order: "none",
  },
  {
    id: "svc_ambulance",
    categorySlug: "urgent",
    subcategory: "Transport and admission",
    name: "Ambulance booking and coordination",
    pricePaise: R(299),
    priceUnit: "coordination_fee",
    durationLabel: "Coordination fee",
    order: "none",
  },
];
// Defaults for fields omitted above: priceUnit 'per_visit', popular false, hasPreferences false,
// allowsQuantity false, imageKey = category iconKey, description/whoComes generic, notForEmergencies true.

export const homeFeedLists = {
  mostBooked: ["svc_nurse_1h", "svc_vitals", "svc_att_12h"],
  forParents: ["svc_att_12h", "svc_companion_2h", "svc_senior_physician"],
  bookAgain: [
    {
      serviceId: "svc_physio_general",
      serviceName: "General physiotherapy session",
      professionalName: "Sunita Sharma",
      lastOn: "2026-12-04",
    },
  ],
};

export const cancellationPolicy = {
  freeUntilHoursBefore: 2,
  keptAfterPaise: R(150),
  text: "Free cancellation until 2 hours before. After that, ₹150 is kept. Full refund if we can’t send someone or they are over 60 minutes late.",
};

// Arrival windows (IST) used every day; Sun 20 Dec is fully booked (screen 34)
export const windowTemplate = [
  ["morning", "08:00", "09:00"],
  ["morning", "09:30", "10:30"],
  ["morning", "10:30", "11:30"],
  ["afternoon", "12:00", "13:00"],
  ["afternoon", "14:00", "15:00"],
  ["afternoon", "15:30", "16:30"],
  ["evening", "17:00", "18:00"],
  ["evening", "18:30", "19:30"],
];
export const fullDays = ["2026-12-20"];
export const fullWindows = { "2026-12-18": ["12:00"] }; // "12:00–1:00 PM · Full" on Fri 18 Dec

export const professionals = [
  {
    id: "pro_priya",
    name: "Priya Verma",
    initials: "PV",
    role: "Nurse",
    qualification: "GNM",
    yearsExperience: 6,
    registrationCheckedOn: "2026-12-02",
    languages: ["Hindi", "English"],
    checks: [
      {
        label: "Nursing registration",
        detail: "UP Nurses & Midwives Council, reg. no. UPNMC-48213",
        checkedOn: "2026-12-02",
      },
      {
        label: "Qualification certificate (GNM) seen",
        detail: "",
        checkedOn: null,
      },
      { label: "Government photo ID matched", detail: "", checkedOn: null },
      {
        label: "Police verification completed",
        detail: "Nov 2026",
        checkedOn: null,
      },
    ],
  },
];

// The booking used on screens 38–53
export const demoBooking = {
  id: "CN-20341",
  status: "unassigned",
  patientId: "pat_rajesh",
  addressId: "adr_home",
  items: [{ serviceId: "svc_nurse_1h", quantity: 1, preferenceId: "any" }],
  window: { date: "2026-12-18", start: "10:30", end: "11:30" }, // IST
  assignBy: "2026-12-18T02:00:00Z", // 7:30 AM IST
  totalPaise: R(599),
  paymentMethod: "upi",
  professionalId: "pro_priya",
  visitCode: "7316",
  eta: { minutes: 15, distanceKm: 2.1, progress: 0.7 },
  lateByMinutes: 20,
  revisedArrivalIst: "11:50",
  arrivedAtIst: "10:41",
  finishedAtIst: "11:32",
  consentAtIst: "10:43",
};

export const visitSummary = {
  readings: [
    { label: "Blood pressure", value: "138/86", unit: "mmHg" },
    { label: "Pulse", value: "78", unit: "per min" },
    { label: "Oxygen (SpO₂)", value: "97", unit: "%" },
    { label: "Temperature", value: "98.4", unit: "°F" },
    { label: "Blood sugar (random)", value: "162", unit: "mg/dL" },
  ],
  notes:
    "Alert and comfortable. Reports mild ankle swelling in the evenings. Taking medicines as listed. Advised to keep feet raised when sitting and to share these readings with his doctor at the next appointment.",
  suggestion: {
    text: "Priya suggests a vitals check in about 1 week",
    serviceId: "svc_vitals",
    disclaimer: "This is a suggestion from the nurse, not a prescription.",
  },
};

export const support = {
  careTeamPhone: "+911200000000",
  hours: "8 AM–10 PM daily · 24 hours during a visit",
  whatsappNumber: "+911200000000",
  whatsappReply: "Replies in about 10 minutes",
  faqs: [
    {
      q: "How do I know who is coming?",
      a: "You see the professional’s name, photo, qualification and registration check once they are assigned, and they say your visit code at the door.",
    },
    {
      q: "When do I get my refund?",
      a: "Refunds go back to the original payment method in 3–5 working days.",
    },
  ],
};
