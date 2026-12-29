import { listGen3PickupPoints } from "@/lib/pickup/gen3Pickup";
import type { PickupPointSnapshot } from "@/config/pickup";

export function fetchActivePickupPoints(): Promise<PickupPointSnapshot[]> {
  return listGen3PickupPoints(true);
}
