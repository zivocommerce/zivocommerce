import { readGen3ShippingSettings } from "@/lib/shipping/gen3Shipping";

export type DeliveryOptions = {
  shippingEnabled: boolean;
  pickupEnabled: boolean;
};

export async function fetchDeliveryOptions(): Promise<DeliveryOptions> {
  const config = await readGen3ShippingSettings();
  return {
    shippingEnabled: config.shipping_enabled,
    pickupEnabled: config.pickup_enabled,
  };
}
