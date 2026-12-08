import {
  carrierOf,
  carrierStateLabel,
  deliveryMoney,
  gokadaActions,
} from "@/lib/carrier";
import type { AdminCarrierInfo, AdminTransactionSummary } from "@/types";

const gokada = (over: Partial<AdminCarrierInfo> = {}): AdminCarrierInfo => ({
  name: "GOKADA",
  reference: "GK-1",
  state: "BOOKED",
  rawState: "pending",
  attempts: 1,
  bookedAt: "2026-12-07T10:00:00.000Z",
  courier: null,
  pickupCode: "4821",
  dropoffCode: "7730",
  trackingUrl: null,
  fee: null,
  feeSource: "QUOTE",
  ...over,
});

const transaction = (
  over: Partial<AdminTransactionSummary> = {},
): AdminTransactionSummary =>
  ({
    id: "ck1",
    reference: "REC-AAA",
    status: "READY",
    fulfillmentType: "DELIVERY",
    deliveryFee: 2000,
    deliveryFeeSource: "QUOTE",
    rider: null,
    carrier: null,
    vendors: [{ orderId: "o1", status: "READY" }],
    ...over,
  }) as unknown as AdminTransactionSummary;

describe("carrierOf", () => {
  it("names who carries it", () => {
    expect(carrierOf(transaction({ fulfillmentType: "PICKUP" }))).toBe(
      "PICKUP",
    );
    expect(carrierOf(transaction())).toBe("NONE");
    expect(
      carrierOf(
        transaction({ rider: { id: "r1", name: "Tunde", phone: null } }),
      ),
    ).toBe("OWN");
    expect(carrierOf(transaction({ carrier: gokada() }))).toBe("GOKADA");
    // Taken back from Gokada for one of ours: ours.
    expect(carrierOf(transaction({ carrier: gokada({ name: "OWN" }) }))).toBe(
      "NONE",
    );
  });
});

describe("gokadaActions", () => {
  it("offers Send to Gokada only for a waiting delivery nobody carries", () => {
    expect(gokadaActions(transaction(), true).canSend).toBe(true);
    expect(gokadaActions(transaction(), false).canSend).toBe(false);
    expect(
      gokadaActions(transaction({ status: "DISPATCHED" }), true).canSend,
    ).toBe(false);
    expect(
      gokadaActions(
        transaction({ rider: { id: "r1", name: "Tunde", phone: null } }),
        true,
      ).canSend,
    ).toBe(false);
    expect(
      gokadaActions(transaction({ carrier: gokada() }), true).canSend,
    ).toBe(false);
  });

  it("offers it again when the booking went unanswered", () => {
    expect(
      gokadaActions(
        transaction({ carrier: gokada({ state: "BOOKING_UNKNOWN" }) }),
        true,
      ).canSend,
    ).toBe(true);
  });

  it("never offers it for two vendors — one trip collects from one", () => {
    expect(
      gokadaActions(
        transaction({
          vendors: [
            { orderId: "o1", status: "READY" },
            { orderId: "o2", status: "READY" },
          ] as never,
        }),
        true,
      ).canSend,
    ).toBe(false);
  });

  it("lets Gokada's booking be taken back only before its rider has it", () => {
    expect(
      gokadaActions(transaction({ carrier: gokada() }), true).canTakeBack,
    ).toBe(true);
    expect(
      gokadaActions(
        transaction({ carrier: gokada({ state: "PICKED_UP" }) }),
        true,
      ).canTakeBack,
    ).toBe(false);
    expect(
      gokadaActions(
        transaction({ carrier: gokada({ state: "BOOKING" }) }),
        true,
      ).canTakeBack,
    ).toBe(false);
  });

  it("locks Assign rider once Gokada's rider is on it", () => {
    expect(
      gokadaActions(transaction({ carrier: gokada() }), true).assignLocked,
    ).toBe(false);
    expect(
      gokadaActions(
        transaction({
          carrier: gokada({
            state: "ASSIGNED",
            courier: { name: "Musa", phone: null, externalId: "GOP1" },
          }),
        }),
        true,
      ).assignLocked,
    ).toBe(true);
  });
});

describe("deliveryMoney", () => {
  it("compares what the buyer paid with what Gokada charged", () => {
    expect(
      deliveryMoney(transaction({ carrier: gokada({ fee: 1800 }) })),
    ).toEqual({
      charged: 2000,
      source: "QUOTE",
      gokada: 1800,
      difference: 200,
    });
  });

  it("has no difference until Gokada has charged", () => {
    expect(deliveryMoney(transaction()).difference).toBeNull();
  });
});

describe("carrierStateLabel", () => {
  it("says what Gokada is doing", () => {
    expect(carrierStateLabel("AT_PICKUP")).toBe("Rider at the vendor");
    expect(carrierStateLabel("NO_RIDER")).toBe("No rider found");
    expect(carrierStateLabel(null)).toBe("—");
  });
});
