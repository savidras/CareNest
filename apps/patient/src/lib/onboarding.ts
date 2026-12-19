import { create } from "zustand";
import type { AddressInput, AreaCheck, CreateAccount } from "@carenest/shared";

/** Draft state shared by the first-run steps: login, code, location, notifications, basic info, terms. */
export const useOnboarding = create<{
  phone: string;
  address: Partial<AddressInput> | null;
  check: AreaCheck | null;
  /** "Get booking updates on WhatsApp" from the login screen. */
  whatsapp: boolean;
  /** True from a verified code until the notifications step, so shared screens know where to go next. */
  welcome: boolean;
  isNewUser: boolean;
  /** Basic info waiting for the Terms sheet on Home; the account is created when the terms are agreed. */
  account: Omit<CreateAccount, "consents"> | null;
}>(() => ({ phone: "", address: null, check: null, whatsapp: true, welcome: false, isNewUser: false, account: null }));

/** Where a signed-in patient lands; the tab layout lives under /(tabs). */
export const HOME_ROUTE = "/home" as const;
