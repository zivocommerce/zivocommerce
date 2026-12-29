export interface ShippingCarrier {
  key: string;
  name: string;
  estimatedDays: number;
}

export const SHIPPING_CARRIERS: ShippingCarrier[] = [
  { key: "ems", name: "EMS Express", estimatedDays: 14 },
  { key: "sf", name: "SF Express", estimatedDays: 7 },
  { key: "dhl", name: "DHL Express", estimatedDays: 5 },
  { key: "fedex", name: "FedEx International", estimatedDays: 6 },
  { key: "ups", name: "UPS Worldwide", estimatedDays: 7 },
];

export const getCarrierByKey = (key: string) =>
  SHIPPING_CARRIERS.find((c) => c.key === key);

export const getCarrierByName = (name: string) =>
  SHIPPING_CARRIERS.find((c) => c.name === name);

export { DEFAULT_SHIPPING_FEE } from "@/lib/kit/shippingCalc";
