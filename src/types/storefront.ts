import type { Product } from "./product";
import type { Vendor } from "./vendor";

export interface StorefrontData {
  vendor: Vendor;
  products: Product[];
  /** What delivery costs — the same figure checkout charges. Absent from an older server. */
  deliveryFee?: number;
  /**
   * FLAT: `deliveryFee` is the price. BY_DISTANCE: priced per trip from the vendor to
   * the picked address (`POST /checkout/delivery-quote`), so `deliveryFee` is only the
   * fallback. Absent from an older server: FLAT.
   */
  deliveryPricing?: "FLAT" | "BY_DISTANCE";
  /** Whether buyers may collect instead. Absent from an older server: no. */
  pickupEnabled?: boolean;
  /** How long a delivery is expected to take. Absent from an older server: 30. */
  deliveryEtaMinutes?: number;
}
