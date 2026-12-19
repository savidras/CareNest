import { create } from "zustand";
import type { SlotWindow, TripDetails } from "@carenest/shared";

export type PaymentMethod = "upi" | "card" | "netbanking";

/** Everything chosen between "Continue" in the cart (28) and payment (36). */
type Draft = {
  patientId: string | null;
  redFlags: boolean | null;
  notes: string;
  allergiesConfirmed: boolean;
  medicinesConfirmed: boolean;
  prescription: { uploadId: string; fileName: string } | null;
  addressId: string | null;
  window: (SlotWindow & { date: string }) | null;
  /** Hospital help only (64). */
  trip: TripDetails | null;
  method: PaymentMethod;
  /** Created at "Pay"; kept so a retry pays the same booking instead of making a second one. */
  bookingId: string | null;
  set: (patch: Partial<Omit<Draft, "set" | "reset">>) => void;
  reset: () => void;
};

const empty = {
  patientId: null,
  redFlags: null,
  notes: "",
  allergiesConfirmed: false,
  medicinesConfirmed: false,
  prescription: null,
  addressId: null,
  window: null,
  trip: null,
  method: "upi" as PaymentMethod,
  bookingId: null,
};

export const useBookingDraft = create<Draft>((set) => ({
  ...empty,
  // A booking made at "Pay" belongs to the choices it was made with; changing one starts afresh.
  set: (patch) =>
    set(
      ["patientId", "window", "addressId", "prescription", "trip"].some((key) => key in patch)
        ? { ...patch, bookingId: null }
        : patch,
    ),
  reset: () => set(empty),
}));
