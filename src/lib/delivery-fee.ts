import type { DeliveryQuote } from "@/types";

/**
 * What the checkout's delivery line says, and the amount it adds — or null while it is
 * not known yet, so no total is shown that the payment would not match.
 *
 * - Flat pricing, a pickup, or a typed address: the flat fee (a typed address has no pin
 *   to price, so checkout charges the flat fee for it too).
 * - Priced by distance: nothing until an address is picked, then the quote for it.
 */
export function deliveryLine(input: {
  delivery: boolean;
  pricing: "FLAT" | "BY_DISTANCE" | undefined;
  flatFee: number;
  typing: boolean;
  picked: boolean;
  quote: {
    data: DeliveryQuote | undefined;
    isLoading: boolean;
    isError: boolean;
  };
}): { amount: number | null; note: string | null } {
  if (!input.delivery) return { amount: 0, note: null };
  if (input.pricing !== "BY_DISTANCE") {
    return { amount: input.flatFee, note: null };
  }
  if (input.typing) {
    return {
      amount: input.flatFee,
      note: "Standard fee for a typed address",
    };
  }
  if (!input.picked) {
    return { amount: null, note: "Calculated once you pick your address" };
  }
  if (input.quote.data)
    return { amount: input.quote.data.deliveryFee, note: null };
  if (input.quote.isError) {
    return { amount: null, note: "Priced when you pay" };
  }
  return { amount: null, note: "Working it out…" };
}
