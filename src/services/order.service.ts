import { request } from "@/lib/api";
import type {
  CheckoutLine,
  CheckoutPayload,
  DeliveryQuote,
  CheckoutResponse,
  OrderStatusView,
} from "@/types";

/** Start payment for a storefront cart. Prices are recomputed by the server. */
export async function createCheckout(
  payload: CheckoutPayload
): Promise<CheckoutResponse> {
  return request<CheckoutResponse>("/checkout", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * What delivery will cost for this cart to this picked address — the figure checkout will
 * charge, remembered by the server for ten minutes.
 */
export async function getDeliveryQuote(payload: {
  items: CheckoutLine[];
  deliveryPlace: { token: string };
}): Promise<DeliveryQuote> {
  return request<DeliveryQuote>("/checkout/delivery-quote", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getOrderStatus(
  reference: string
): Promise<OrderStatusView> {
  return request<OrderStatusView>(
    `/checkout/${encodeURIComponent(reference)}`
  );
}

/**
 * The buyer cancelling the whole order, proven with the phone number it was placed with.
 * Refused with the reason (worded for the buyer) once a vendor has it ready or a rider
 * has it. Answers with the order as it now stands.
 */
export async function cancelOrder(
  reference: string,
  phone: string
): Promise<OrderStatusView> {
  return request<OrderStatusView>(
    `/checkout/${encodeURIComponent(reference)}/cancel`,
    { method: "POST", body: JSON.stringify({ phone }) }
  );
}

/**
 * Ask Paystack directly whether this order was paid. For the moment a buyer lands back
 * here before Paystack's webhook has — it settles the order the same way the webhook does.
 */
export async function verifyOrder(
  reference: string
): Promise<OrderStatusView> {
  return request<OrderStatusView>(
    `/checkout/${encodeURIComponent(reference)}/verify`,
    { method: "POST" }
  );
}
