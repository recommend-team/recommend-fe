"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { createCheckout, getDeliveryQuote } from "@/services";
import { ApiError } from "@/lib/api";
import type {
  CheckoutLine,
  CheckoutPayload,
  CheckoutResponse,
  DeliveryQuote,
} from "@/types";

export function useCheckout() {
  return useMutation<CheckoutResponse, ApiError, CheckoutPayload>({
    mutationFn: createCheckout,
  });
}

/**
 * What delivery costs for this cart to the picked address, when the store is priced by
 * distance. Asked again when the address or the cart changes; the server remembers each
 * quote for ten minutes, so the figure shown is the figure charged.
 */
export function useDeliveryQuote(
  items: CheckoutLine[],
  token: string | null,
  enabled: boolean,
) {
  return useQuery<DeliveryQuote, ApiError>({
    queryKey: ["delivery-quote", token, items],
    queryFn: () =>
      getDeliveryQuote({ items, deliveryPlace: { token: token as string } }),
    enabled: enabled && !!token && items.length > 0,
    // Under the server's ten minutes, so a quote shown is never one it has forgotten.
    staleTime: 8 * 60_000,
    // A refusal (another vendor in the basket, a changed cart) won't change on retry.
    retry: (count, error) => error.status >= 500 && count < 2,
  });
}
