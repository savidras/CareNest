import { create } from "zustand";
import type { CartItem, ServiceCard } from "@carenest/shared";

export type CartLine = CartItem & {
  name: string;
  imageKey: string;
  unitPaise: number;
  preferenceLabel: string | null;
  priceUnit: ServiceCard["priceUnit"];
  allowsQuantity: boolean;
};

/**
 * One booking = one visit by one type of professional, so the cart holds services from a
 * single category (screen 22 asks before switching).
 */
type CartState = {
  categorySlug: string | null;
  lines: CartLine[];
  add: (service: ServiceCard, preference?: { id: string; label: string; pricePaise: number }) => void;
  setQuantity: (serviceId: string, quantity: number) => void;
  replaceWith: (service: ServiceCard, preference?: { id: string; label: string; pricePaise: number }) => void;
  clear: () => void;
};

const line = (
  service: ServiceCard,
  preference?: { id: string; label: string; pricePaise: number },
): CartLine => ({
  serviceId: service.id,
  quantity: 1,
  preferenceId: preference?.id ?? null,
  preferenceLabel: preference && preference.id !== "any" ? preference.label : null,
  name: service.name,
  imageKey: service.imageKey,
  unitPaise: preference?.pricePaise ?? service.pricePaise,
  priceUnit: service.priceUnit,
  allowsQuantity: service.allowsQuantity,
});

export const useCart = create<CartState>((set) => ({
  categorySlug: null,
  lines: [],
  add: (service, preference) =>
    set((state) =>
      state.lines.some((value) => value.serviceId === service.id)
        ? state
        : { categorySlug: service.categorySlug, lines: [...state.lines, line(service, preference)] },
    ),
  setQuantity: (serviceId, quantity) =>
    set((state) => {
      const lines =
        quantity <= 0
          ? state.lines.filter((value) => value.serviceId !== serviceId)
          : state.lines.map((value) =>
              value.serviceId === serviceId ? { ...value, quantity: Math.min(31, quantity) } : value,
            );
      return { lines, categorySlug: lines.length ? state.categorySlug : null };
    }),
  replaceWith: (service, preference) =>
    set({ categorySlug: service.categorySlug, lines: [line(service, preference)] }),
  clear: () => set({ categorySlug: null, lines: [] }),
}));

export const cartCount = (lines: CartLine[]) => lines.reduce((sum, value) => sum + value.quantity, 0);
export const cartTotal = (lines: CartLine[]) =>
  lines.reduce((sum, value) => sum + (value.priceUnit === "lab_price_extra" ? 0 : value.unitPaise * value.quantity), 0);
