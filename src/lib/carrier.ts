import type { AdminTransactionSummary } from "@/types";

/** Who carries a delivery, as the badge says it. */
export type CarrierKind = "PICKUP" | "OWN" | "GOKADA" | "NONE";

export const CARRIER_LABELS: Record<CarrierKind, string> = {
  PICKUP: "Pickup",
  OWN: "Our rider",
  GOKADA: "Gokada",
  NONE: "Not assigned",
};

/** Gokada states after its rider has the parcel: too late to take it back. */
const COLLECTED = ["PICKED_UP", "AT_DROPOFF", "DELIVERED"];

/** Statuses a delivery can still be handed to a carrier in. */
const WAITING = ["PAID", "READY"];

export function carrierOf(t: AdminTransactionSummary): CarrierKind {
  if (t.fulfillmentType === "PICKUP") return "PICKUP";
  if (t.carrier?.name === "GOKADA") return "GOKADA";
  if (t.rider) return "OWN";
  return "NONE";
}

/**
 * Which Gokada actions this delivery allows — the same rules the server applies, so a
 * button is only shown when pressing it can work.
 */
export function gokadaActions(
  t: AdminTransactionSummary,
  gokadaOn: boolean,
): {
  /** "Send to Gokada now": waiting, nobody on it, Gokada not already booked. */
  canSend: boolean;
  /** "Take back from Gokada": Gokada has it, and its rider has not collected it. */
  canTakeBack: boolean;
  /** "Assign rider" is locked: Gokada's rider was first. */
  assignLocked: boolean;
} {
  const kind = carrierOf(t);
  const waiting = WAITING.includes(t.status);
  const state = t.carrier?.state ?? null;
  const unclear = state === "BOOKING_UNKNOWN";

  return {
    canSend:
      gokadaOn &&
      waiting &&
      t.fulfillmentType === "DELIVERY" &&
      !t.rider &&
      (kind !== "GOKADA" || unclear) &&
      t.vendors.filter((v) => v.status !== "CANCELLED").length === 1,
    canTakeBack:
      kind === "GOKADA" &&
      waiting &&
      state !== "BOOKING" &&
      !(state && COLLECTED.includes(state)),
    assignLocked: kind === "GOKADA" && !!t.carrier?.courier,
  };
}

/**
 * The delivery money in one line: what the buyer was charged, how it was set, what
 * Gokada charged, and the difference — the figure that says whether delivery lost money.
 */
export function deliveryMoney(t: AdminTransactionSummary): {
  charged: number;
  source: "QUOTE" | "FLAT" | null;
  gokada: number | null;
  /** Charged minus Gokada's fee: positive is kept, negative is lost. */
  difference: number | null;
} {
  const gokada = t.carrier?.fee ?? null;
  return {
    charged: t.deliveryFee,
    source: t.deliveryFeeSource ?? null,
    gokada,
    difference:
      gokada === null ? null : Math.round((t.deliveryFee - gokada) * 100) / 100,
  };
}

/** Gokada's state, in words for the table. */
export function carrierStateLabel(state: string | null | undefined): string {
  switch (state) {
    case "BOOKING":
      return "Booking…";
    case "BOOKING_UNKNOWN":
      return "Booking unclear — check Gokada";
    case "BOOKED":
      return "Finding a rider";
    case "ASSIGNED":
      return "Rider on the way to the vendor";
    case "AT_PICKUP":
      return "Rider at the vendor";
    case "PICKED_UP":
      return "Rider has it";
    case "AT_DROPOFF":
      return "Rider at the buyer";
    case "DELIVERED":
      return "Delivered";
    case "CANCELLED":
      return "Cancelled by Gokada";
    case "NO_RIDER":
      return "No rider found";
    case "FAILED":
      return "Failed";
    default:
      return state ?? "—";
  }
}
