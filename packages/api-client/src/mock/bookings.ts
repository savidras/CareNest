import * as s from "@carenest/shared";
import * as seed from "./seed.ts";
import { getService } from "./catalogue.ts";
import { windowFor } from "./time.ts";

export const terminalStatuses = new Set<s.BookingStatus>([
  "completed",
  "cancelled",
  "expired",
  "approval_declined",
]);
export const statusHeadlines: Record<s.BookingStatus, string> = {
  pending_payment: "Complete your payment",
  payment_failed: "Payment failed",
  awaiting_approval: "Awaiting clinical approval",
  approval_declined: "Order not approved",
  unassigned: "Finding your professional",
  assigned: "Nurse assigned",
  on_the_way: "On the way",
  running_late: "Running late",
  in_progress: "Visit in progress",
  completed: "Visit completed",
  cancelled: "Visit cancelled",
  expired: "Slot hold expired",
};
const priya = s.ProfessionalBrief.parse(seed.professionals[0]);
export function rebuildBooking(
  booking: s.Booking,
  now: number,
  lateMinutes = 20,
): s.Booking {
  const status = booking.status;
  const active = !terminalStatuses.has(status);
  const assigned = [
    "assigned",
    "on_the_way",
    "running_late",
    "in_progress",
    "completed",
  ].includes(status);
  booking.headline = statusHeadlines[status];
  booking.professional = assigned ? (booking.professional ?? priya) : null;
  booking.visitCode = assigned ? "7316" : null;
  booking.eta = status === "on_the_way" ? { ...seed.demoBooking.eta } : null;
  booking.revisedArrival =
    status === "running_late"
      ? new Date(
          Date.parse(booking.window.end) + lateMinutes * 60000,
        ).toISOString()
      : null;
  booking.message = {
    pending_payment: "Your arrival window is held for 10 minutes.",
    payment_failed: "Your UPI app reported that the payment was declined.",
    awaiting_approval:
      "A CareNest clinician will review the doctor’s order. Payment is held until approved.",
    approval_declined:
      "The order was not approved. No payment has been captured.",
    unassigned: "We will share the professional’s details once assigned.",
    assigned: `${booking.professional?.name} will arrive ${booking.window.label}.`,
    on_the_way: "Your professional is on the way.",
    running_late:
      "Your professional is running late. We have updated the arrival time.",
    in_progress: "Your professional has started the visit.",
    completed: "Your visit summary is ready.",
    cancelled: "Your booking has been cancelled.",
    expired: "Choose an arrival window again to continue.",
  }[status];
  const cancellable = active && status !== "in_progress";
  booking.actions = {
    canCancel: cancellable,
    canReschedule:
      cancellable && !["pending_payment", "payment_failed"].includes(status),
    freeCancelUntil: new Date(
      Date.parse(booking.window.start) - 7200000,
    ).toISOString(),
    canCall: assigned && status !== "completed",
    canRate: status === "completed",
    hasSummary: status === "completed",
  };
  if (["in_progress", "completed"].includes(status))
    booking.arrivedAt ??= new Date(
      Date.parse(booking.window.start) + 11 * 60000,
    ).toISOString();
  if (status === "completed")
    booking.finishedAt ??= new Date(
      Date.parse(booking.window.start) + 62 * 60000,
    ).toISOString();
  const steps: [s.TimelineStep["key"], string][] = [
    ["booked", "Booked"],
    ["assigned", "Professional assigned"],
    ["on_the_way", "On the way"],
    ...(status === "running_late"
      ? [["running_late", "Running late"] as [s.TimelineStep["key"], string]]
      : []),
    ["in_progress", "Visit started"],
    ["completed", "Visit completed"],
  ];
  if (status === "cancelled") {
    const previous = new Map(booking.timeline.map((step) => [step.key, step]));
    booking.timeline = [
      {
        key: "cancelled",
        label: "Cancelled",
        state: "done",
        at: previous.get("cancelled")?.at ?? new Date(now).toISOString(),
        note: null,
      },
      {
        key: "refund_started",
        label: "Refund started",
        state: booking.payment.state === "refunded" ? "done" : "current",
        at: previous.get("refund_started")?.at ?? new Date(now).toISOString(),
        note: null,
      },
      {
        key: "refund_complete",
        label: "Refund complete",
        state: booking.payment.state === "refunded" ? "done" : "upcoming",
        at:
          booking.payment.state === "refunded"
            ? new Date(now).toISOString()
            : null,
        note: null,
      },
    ];
  } else {
    const index = Math.max(
      0,
      steps.findIndex(([key]) => key === status),
    );
    const previous = new Map(booking.timeline.map((step) => [step.key, step]));
    booking.timeline = steps.map(([key, label], position) => ({
      key,
      label,
      state:
        position < index || status === "completed"
          ? "done"
          : position === index
            ? "current"
            : "upcoming",
      at:
        position <= index
          ? (previous.get(key)?.at ?? new Date(now).toISOString())
          : null,
      note: null,
    }));
  }
  if (booking.payment.state === "paid")
    booking.payment.label = `₹${booking.payment.totalPaise / 100} paid · ${booking.payment.method?.toUpperCase()}`;
  return s.Booking.parse(booking);
}
export function seedBookings(): s.Booking[] {
  const patient = seed.patients[1];
  const base: s.Booking = s.Booking.parse({
    id: seed.demoBooking.id,
    status: "unassigned",
    headline: "",
    message: "",
    services: [
      {
        serviceId: "svc_nurse_1h",
        name: getService("svc_nurse_1h").name,
        quantity: 1,
        preference: "Any available nurse",
        amountPaise: 59900,
      },
    ],
    patient,
    address: seed.addresses[0],
    window: windowFor("2026-12-18", "10:30", "11:30", "morning"),
    assignBy: seed.demoBooking.assignBy,
    holdExpiresAt: null,
    professional: null,
    visitCode: null,
    eta: null,
    revisedArrival: null,
    arrivedAt: null,
    finishedAt: null,
    timeline: [],
    payment: {
      totalPaise: 59900,
      method: "upi",
      state: "paid",
      label: "₹599 paid · UPI",
    },
    actions: {
      canReschedule: true,
      canCancel: true,
      freeCancelUntil: null,
      canCall: false,
      canRate: false,
      hasSummary: false,
    },
    createdAt: "2026-12-17T04:30:00Z",
  });
  const past = JSON.parse(JSON.stringify(base)) as s.Booking;
  past.id = "CN-20340";
  past.status = "completed";
  past.patient = s.Booking.shape.patient.parse(seed.patients[0]);
  past.services = [
    {
      serviceId: "svc_physio_general",
      name: getService("svc_physio_general").name,
      quantity: 1,
      preference: null,
      amountPaise: 89900,
    },
  ];
  past.window = windowFor("2026-12-04", "10:30", "11:30", "morning");
  past.professional = {
    ...priya,
    id: "pro_sunita",
    name: "Sunita Sharma",
    initials: "SS",
    role: "Physiotherapist",
    qualification: "BPT",
  };
  past.payment.totalPaise = 89900;
  past.createdAt = "2026-12-03T04:30:00Z";
  return [
    rebuildBooking(base, Date.parse(base.createdAt)),
    rebuildBooking(past, Date.parse("2026-12-04T06:02:00Z")),
  ];
}
export function bookingCard(booking: s.Booking): s.BookingCard {
  return s.BookingCard.parse({
    ...booking,
    serviceName: booking.services.map((service) => service.name).join(", "),
    patientName: booking.patient.fullName,
  });
}

export function demoPdf(label: string): string {
  const safe = label.replace(/[^a-zA-Z0-9 .-]/g, " ");
  const content = `BT /F1 14 Tf 50 750 Td (SIMULATED DEMO - ${safe}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return `data:application/pdf,${encodeURIComponent(pdf)}`;
}
