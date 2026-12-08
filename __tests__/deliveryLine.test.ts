import { deliveryLine } from "@/lib/delivery-fee";

const base = {
  delivery: true,
  pricing: "BY_DISTANCE" as const,
  flatFee: 1500,
  typing: false,
  picked: true,
  quote: { data: undefined, isLoading: false, isError: false },
};

describe("deliveryLine", () => {
  it("is nothing on a pickup", () => {
    expect(deliveryLine({ ...base, delivery: false })).toEqual({
      amount: 0,
      note: null,
    });
  });

  it("is the flat fee where the store is priced flat", () => {
    expect(deliveryLine({ ...base, pricing: "FLAT" }).amount).toBe(1500);
    // An older server says nothing: flat.
    expect(deliveryLine({ ...base, pricing: undefined }).amount).toBe(1500);
  });

  it("waits for an address before showing a price", () => {
    expect(deliveryLine({ ...base, picked: false })).toEqual({
      amount: null,
      note: "Calculated once you pick your address",
    });
  });

  it("shows the quote for the picked address", () => {
    expect(
      deliveryLine({
        ...base,
        quote: {
          data: { deliveryFee: 2100, source: "QUOTE" },
          isLoading: false,
          isError: false,
        },
      }),
    ).toEqual({ amount: 2100, note: null });
  });

  it("shows no amount while the quote is being worked out", () => {
    expect(
      deliveryLine({
        ...base,
        quote: { data: undefined, isLoading: true, isError: false },
      }).amount,
    ).toBeNull();
  });

  it("charges a typed address the flat fee, and says so", () => {
    expect(deliveryLine({ ...base, typing: true, picked: false })).toEqual({
      amount: 1500,
      note: "Standard fee for a typed address",
    });
  });

  it("leaves the price to payment when the quote can't be had", () => {
    expect(
      deliveryLine({
        ...base,
        quote: { data: undefined, isLoading: false, isError: true },
      }),
    ).toEqual({ amount: null, note: "Priced when you pay" });
  });
});
